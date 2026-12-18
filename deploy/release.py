"""Linux release transaction. stdout carries only the operator verification protocol."""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import select
import subprocess
import sys


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def docker(*args, timeout=120, origin=None):
    env = {k: os.environ[k] for k in ("HOME", "PATH", "USER", "DOCKER_CONFIG") if k in os.environ}
    if origin:
        env["PORTAL_ORIGIN"] = origin
    return subprocess.run(["docker", "--host", "unix:///var/run/docker.sock", *args],
                          env=env, check=True, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, timeout=timeout, text=True).stdout.strip()


def inspect(kind, name):
    return json.loads(docker(kind, "inspect", name))[0]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class Releases:
    def __init__(self, base, project, edge):
        self.base = base
        self.project = project
        self.dev = project.startswith("dev-")
        self.origin = "https://" + ("dev-" if self.dev else "") + "gameportal.hereme.no"
        self.edge = edge
        self.network = project + "_ingress"
        self.state = base / "releases.json"

    def save(self, state):
        temp = self.state.with_suffix(".next")
        with temp.open("w") as out:
            json.dump(state, out, indent=2)
            out.flush()
            os.fsync(out.fileno())
        temp.replace(self.state)
        fd = os.open(self.base, os.O_RDONLY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)

    def ingress(self, create):
        if create and self.network not in docker("network", "ls", "--format", "{{.Name}}").splitlines():
            docker("network", "create", "--driver", "bridge", "--internal", self.network)
        network = inspect("network", self.network)
        require(network["Driver"] == "bridge" and network["Internal"], "Expected an internal ingress bridge")
        for cid in network["Containers"]:
            labels = inspect("container", cid)["Config"]["Labels"]
            binding = (labels.get("com.docker.compose.project"), labels.get("com.docker.compose.service"))
            require(binding in {(self.project, "web"), (self.edge, "edge")}, "Unexpected ingress member")

    def compose(self, release, *args):
        root = Path(release["directory"])
        require(root.parent == self.base / "releases" and root.name.startswith(release["revision"] + "-"),
                "Unexpected release path")
        require((root / ".env").read_text() == "REVISION=" + release["revision"] + "\n" and
                digest(root / "deploy/compose.yaml") == release["compose"], "Release definition changed")
        return docker("compose", "--env-file", root / ".env", "-p", self.project,
                      "-f", root / "deploy/compose.yaml", *args, origin=self.origin, timeout=600 if args[0] == "build" else 120)

    def tested_image(self, revision, checksum):
        dev = Releases(self.base.with_name("dev-" + self.base.name), "dev-" + self.project, self.edge)
        with (dev.base / "deploy.lock").open("r") as lock:
            fcntl.flock(lock, fcntl.LOCK_SH | fcntl.LOCK_NB)
            state = json.loads(dev.state.read_text())
            active = state["active"]
            require(state["public"] and not state["pending"] and active and
                    active["revision"] == revision and active["archive"] == checksum,
                    "Production requires the exact active, public dev release")
            dev.ingress(False)
            dev.verify(active, True)
            return active["image"]

    def prepare(self, revision, run, checksum):
        require(re.fullmatch("[0-9a-f]{40}", revision) and re.fullmatch("[0-9a-f]{32}", run),
                "Invalid release identity")
        archive = self.base / (run + ".tar.gz")
        require(digest(archive) == checksum, "Archive checksum mismatch")
        tested = None if self.dev else self.tested_image(revision, checksum)
        root = self.base / "releases" / (revision + "-" + run)
        root.mkdir(parents=True)
        subprocess.run(["tar", "-xzf", archive, "-C", root], check=True, umask=0o022, timeout=60)
        archive.unlink()
        (root / ".env").write_text("REVISION=" + revision + "\n")
        tag = self.project + "-web:" + revision
        release = dict(directory=str(root), revision=revision, tag=tag, archive=checksum,
                       compose=digest(root / "deploy/compose.yaml"),
                       files={"/": digest(root / "public/index.html"), "/style.css": digest(root / "public/style.css"),
                              **{"/" + file.name: digest(file) for file in (root / "public").glob("*.js")}})
        self.compose(release, "config", "--quiet")
        if tag not in docker("image", "ls", "--format", "{{.Repository}}:{{.Tag}}").splitlines():
            if tested:
                docker("tag", tested, tag)
            else:
                self.compose(release, "build", "web")
        image = inspect("image", tag)
        require(not tested or image["Id"] == tested, "Production tag differs from tested image")
        require(image["Config"]["Labels"].get("org.opencontainers.image.revision") == revision,
                "Image revision mismatch")
        return dict(release, image=image["Id"])

    def check_image(self, release):
        require(inspect("image", release["tag"])["Id"] == release["image"], "Release image changed or missing")

    def verify(self, release, public):
        self.check_image(release)
        cid = self.compose(release, "ps", "-q", "web")
        require(cid, "Gameportal is not running")
        live = inspect("container", cid)
        require(live["Image"] == release["image"] and live["State"]["Health"]["Status"] == "healthy"
                and not live["HostConfig"]["PortBindings"] and not live["Mounts"]
                and set(live["NetworkSettings"]["Networks"]) == {self.network}, "Running service mismatch")

        def fetch(path):
            return docker("run", "--rm", "--network", self.network, "--entrypoint", "wget",
                          release["image"], "-T", "5", "-qO-", "http://" + self.project + "-web:8080" + path, timeout=20)

        require(json.loads(fetch("/ready")) == dict(service="gameportal", revision=release["revision"]),
                "Private readiness mismatch")
        require(fetch("/") == (Path(release["directory"]) / "public/index.html").read_text().strip(),
                "Private catalog mismatch")
        if public:
            print(json.dumps(dict(verify=release["revision"], dev=self.dev, files=release["files"])), flush=True)
            require(select.select([sys.stdin], [], [], 60)[0] and sys.stdin.readline().strip() == release["revision"],
                    "Public verification failed or operator disconnected")

    def start(self, release, public):
        self.check_image(release)
        self.compose(release, "up", "-d", "--no-build", "--pull", "never", "--wait", "--wait-timeout", "90")
        self.verify(release, public)

    def recover(self, state):
        candidate = state["pending"]
        if state["active"]:
            self.start(state["active"], state["public"])
        else:
            self.compose(candidate, "down")
        self.save(dict(state, pending=None))
        print("Recovered previous verified state", file=sys.stderr)

    def execute(self, action, *upload):
        with (self.base / "deploy.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            state = json.loads(self.state.read_text()) if self.state.exists() else dict(
                active=None, previous=None, pending=None, public=False)
            if state["pending"]:
                require(action == "recover", "Interrupted cutover. Run recover before other actions")
                self.ingress(False)
                self.recover(state)
                return
            active = state["active"]
            if action == "bootstrap" and not active:
                require(not docker("ps", "-aq", "--filter", "label=com.docker.compose.project=" + self.project),
                        "Refusing to take over existing project")
            else:
                require(active, "Bootstrap a private release first")
            self.ingress(action == "bootstrap")
            if action in ("promote", "verify"):
                public = action == "promote" or state["public"]
                self.verify(active, public)
                if action == "promote":
                    self.save(dict(state, public=True))
                return
            if action == "rollback":
                candidate = state["previous"]
                require(candidate, "No previous verified release")
            elif action in ("bootstrap", "deploy"):
                require(state["public"] == (action == "deploy"),
                        "Use bootstrap before promotion and deploy afterwards")
                require(not active or upload[0] != active["revision"], "Revision already active")
                candidate = self.prepare(*upload)
            else:
                raise RuntimeError("No pending recovery or unknown action")
            if active:
                self.check_image(active)
                self.compose(active, "config", "--quiet")
            self.check_image(candidate)
            pending = dict(state, pending=candidate)
            self.save(pending)
            try:
                self.start(candidate, state["public"])
            except Exception:
                try:
                    print(self.compose(candidate, "ps", "-a"), file=sys.stderr)
                    print(self.compose(candidate, "logs", "--tail", "40", "web"), file=sys.stderr)
                finally:
                    self.recover(pending)
                raise
            self.save(dict(state, active=candidate, previous=active if state["public"] else None))


if __name__ == "__main__":
    os.umask(0o077)
    base, project, edge, action, *upload = sys.argv[1:]
    Releases(Path(base), project, edge).execute(action, *upload)
