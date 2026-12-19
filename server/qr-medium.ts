import QRCode from 'qrcode';

// URL in, unpadded row-major 0/1 cells out. Room owns invitation identity.
export function encodeInvitation(url: string): number[][] {
  const grid = QRCode.create(url, {errorCorrectionLevel:'M'}).modules;
  return Array.from({length:grid.size}, (_, row) =>
    Array.from({length:grid.size}, (_, col) => grid.get(row, col)));
}
