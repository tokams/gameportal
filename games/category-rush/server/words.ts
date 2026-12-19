// The two languages have independent answers. Keep common variants explicit
// so that the game can check spelling without guessing at inflections.
// The first entry for each playable letter is the example shown on timeout.
type Bank = {en:string[]; pl:string[]};
const list = (words:string) => words.trim().split(/[|\n]/).map(word=>word.trim());

export const animal:Bank = {
  en:list(`
    ant|aardvark|aardwolf|abalone|adder|African elephant|African grey parrot|African lion|albatross|alley cat
    alligator|alligator snapping turtle|alpaca|American bison|American eagle|anaconda|anchovy|angelfish
    anglerfish|anteater|antelope|ape|aphid|Arctic fox|Arctic hare|Arctic wolf|armadillo|Asian elephant|asp
    axolotl|aye-aye
    bear|baboon|badger|bald eagle|bandicoot|barn owl|barnacle|barracuda|basilisk|bass|bat|beaver|bee|beetle
    beluga|beluga whale|bighorn sheep|bison|black bear|black panther|black widow|black widow spider|blackbird
    blue jay|blue whale|bluebird|boa|boa constrictor|boar|bobcat|bonobo|bottlenose dolphin|brown bear
    budgerigar|budgie|buffalo|bull|bulldog|bullfrog|bumblebee|bunny|butterfly
    cat|calf|camel|canary|canine|capuchin|capybara|caribou|carp|cassowary|catbird|caterpillar|catfish
    Cavalier King Charles spaniel|centipede|chameleon|chamois|cheetah|chick|chicken|chicken hawk|chihuahua
    chimp|chimpanzee|chinchilla|chipmunk|chough|cicada|civet|clam|clownfish|cobra|cock|cockatiel|cockatoo
    cockerel|cockroach|cod|collie|condor|coral|corgi|cormorant|cougar|cow|coyote|crab|crane|crawfish|crayfish
    cricket|crocodile|crow|cuckoo|cuttlefish
    dog|dachshund|daddy longlegs|dalmatian|damselfly|deer|deerhound|devil ray|dingo|dinosaur|dodo|dolphin
    donkey|dormouse|dove|dragonfly|drake|dromedary|duck|duckling|dugong|dung beetle
    elephant|eagle|earless seal|earthworm|earwig|echidna|eel|egret|electric eel|elephant seal|elf owl|elk
    emperor penguin|emu|ermine|ewe
    fox|falcon|fawn|fennec|fennec fox|ferret|field mouse|finch|fire ant|firefly|fish|flamingo|flea|flounder|fly
    flying fish|flying fox|flying squirrel|foal|frog|fruit bat|fruit fly|fur seal
    giraffe|gazelle|gecko|gerbil|German shepherd|giant panda|giant squid|gibbon|gnu|goat|goatfish|golden eagle
    golden retriever|goldfish|goose|gopher|gorilla|goshawk|grasshopper|gray squirrel|gray wolf|Great Dane
    great white shark|green turtle|greenfly|grey squirrel|grey wolf|greyhound|grizzly|grizzly bear|groundhog
    grouper|guinea fowl|guinea pig|gull|guppy
    horse|hamster|hare|harp seal|hawk|hedgehog|hen|heron|herring|hippo|hippopotamus|honey badger|honey bee
    honeybee|hornet|hummingbird|hummingbird hawk-moth|humpback whale|husky|hyena|hyrax
    iguana|ibex|ibis|icefish|impala|inchworm|indri|insect|Irish setter|Irish wolfhound
    jaguar|jackal|jackdaw|jackrabbit|jaguarundi|Japanese macaque|jay|jellyfish|jerboa|June bug
    kangaroo|kakapo|kea|kestrel|kid|killer whale|king cobra|king crab|king penguin|kingfisher|kite|kitten|kiwi
    koala|koala bear|koi|Komodo dragon|Komodo monitor|kookaburra|krill|kudu
    lion|labrador|ladybird|ladybug|lamb|lamprey|lapwing|lark|leech|lemming|lemur|leopard|leopard seal|lioness
    lionfish|lizard|llama|lobster|locust|longhorn|loris|louse|lovebird|lungfish|lynx
    monkey|macaque|macaw|mackerel|magpie|mallard|mammoth|manatee|mandrill|manta|manta ray|mantis|mare|marlin
    marmot|marten|mayfly|meadowlark|meerkat|millipede|miniature poodle|mink|mockingbird|mole|mongoose
    monitor lizard|moose|moray|moray eel|mosquito|moth|mountain goat|mountain lion|mouse|mudskipper|mule
    musk ox|muskox|mussel|mustang
    newt|narwhal|nautilus|nighthawk|nightingale|nightjar|numbat|nurse shark|nuthatch|nutria
    owl|oarfish|ocelot|octopus|oilbird|okapi|olm|opossum|orang utan|orang-utan|orangutan|orca|oriole|oryx
    osprey|ostrich|otter|otterhound|ox|oxpecker|oyster
    panda|panda bear|pangolin|panther|panther chameleon|parakeet|parrot|parrotfish|partridge|peacock|peafowl
    peahen|pekingese|pelican|penguin|perch|peregrine falcon|petrel|pheasant|pig|pigeon|piglet|pike|pill bug
    piranha|pit bull|pitbull|platypus|polar bear|polecat|pony|poodle|porcupine|porpoise|possum|prairie dog
    prawn|praying mantis|puffer fish|pufferfish|puffin|pug|pug dog|puma|puppy|python
    quagga|quail|queen ant|queen bee|quetzal|quokka|quoll
    rabbit|raccoon|racoon|ram|rat|rattlesnake|raven|ray|red deer|red fox|red panda|red squirrel|reindeer|rhea
    rhino|rhinoceros|ring-tailed lemur|ringtail|roach|roadrunner|robin|roe deer|rook|rooster|rottweiler
    snake|sable|sailfish|salamander|salmon|sardine|scallop|scorpion|sea anemone|sea bird|sea cucumber|sea gull
    sea horse|sea lion|sea otter|sea snake|sea star|sea turtle|sea urchin|seagull|seahorse|seal|serval|shark
    sheep|shepherd dog|shrew|shrimp|silkworm|skink|skunk|sloth|slug|snail|snow leopard|snowy owl|sole|sow
    sparrow|sparrowhawk|sperm whale|spider|spider monkey|sponge|springbok|squid|squirrel|stag|stallion|starfish
    starling|stick insect|stingray|stoat|stork|sturgeon|swallow|swan|swan goose|swift|swordfish
    tiger|tabby|tadpole|tamarin|tapir|tarantula|tarsier|Tasmanian devil|termite|tern|terrapin|terrier|thrush
    tick|tiger moth|tiger shark|tiger snake|toad|tortoise|toucan|tree frog|treefrog|trout|tsetse fly|tuna
    turkey|turkey vulture|turtle
    uakari|umbrellabird|unau|urchin|urial
    vulture|vampire bat|vervet monkey|vicuna|vicuña|viper|vixen|vole
    wolf|wallaby|walrus|warthog|wasp|water buffalo|water vole|weasel|western gorilla|whale|whale shark|whippet
    white shark|wild boar|wild cat|wildcat|wildebeest|wolfhound|wolverine|wombat|woodchuck|woodlouse|woodpecker
    worm|wren
    x-ray fish|x-ray tetra|xerus
    yak|yellow jacket|yellowfin tuna|yellowhammer|yellowjacket|Yorkshire terrier
    zebra|zander|zebra finch|zebra shark|zebu|zorilla
  `),
  pl:list(`
    alpaka|agama|aksolotl|aksolotl meksykański|albatros|aligator|aligator amerykański|aligator chiński|amstaf
    amur|anakonda|anakonda zielona|antylopa|antylopa gnu|ara|ara ararauna|australijski pies pasterski
    bocian|barakuda|baran|baranek|bawół|bażant|bączek|bąk|bernardyn|białucha|biały niedźwiedź|biedronka
    biedronka siedmiokropka|bielik|bielinek|bielinek kapustnik|bieługa|bizon|błazenek|błotniak|boa|boa dusiciel
    bocian biały|bocian czarny|bociek|bokser|borsuk|borsuk europejski|bóbr|buldog|buldog amerykański
    buldog angielski|buldog francuski|butlonos|byk
    chomik|chart|chihuahua|chomik dżungarski|chomik europejski|chomik Roborowskiego|chomik syryjski|chow chow
    chrabąszcz|chrabąszcz majowy|chruścik|chrząszcz|cielak|cielę|ciernik|cietrzew|cocker spaniel|corgi|cykada
    cyweta|czajka|czajka zwyczajna|czapla|czapla siwa|czarna pantera|czarna wdowa|czarny łabędź|czeczotka
    człowiek|czubatka
    ćma
    delfin|dalmatyńczyk|daniel|delfin zwyczajny|diabeł tasmański|dingo|dinozaur|dławigad|doberman|dodo|dog
    dog argentyński|dog niemiecki|dorsz|dorsz atlantycki|dromader|drozd|dudek|dudek zwyczajny|dzięcioł
    dzięcioł czarny|dzięcioł duży|dzięcioł zielony|dzięciołek|dzik|dzika świnia|dziki kot|dziobak|dżdżownica
    dżdżownica ziemna
    edredon|eland|eland olbrzymi|emu
    foka|fenek|fenek pustynny|flaming|flaming różowy|flądra|foka obrączkowana|foka pospolita|foka szara
    foksterier|foksterier szorstkowłosy|fregata|fretka
    goryl|gacek|gacek brunatny|gajówka|gawron|gazela|gąbka|gągoł|gąsienica|gąsior|gekon|gepard|gęś|gęś domowa
    gęś zbożowa|gibon|gil|glonojad|głowacz|głuptak|głuszec|gnu|golden retriever|gołąb|gołąb grzywacz|gołąbek
    goryl górski|goryl nizinny|grizzly|gronostaj|grubodziób|grzechotnik|grzywacz|gupik|guziec|gżegżółka
    hipopotam|halibut|harpia|hiena|hiena brunatna|hiena cętkowana|hiena pręgowana|hipopotam karłowaty
    hipopotam nilowy|homar|humbak|husky
    indyk|ibis|ibis czerwony|ichtiozaur|iglicznia|iguana|impala|indri|indyczka|insekt|irbis
    jeż|jagnię|jaguar|jaguar amerykański|jaguarundi|jak|jak domowy|jałówka|jamnik|jaskółka|jaskółka dymówka
    jaskółka oknówka|jastrząb|jastrząb zwyczajny|jaszczurka|jaszczurka zielona|jaszczurka zwinka|jazgarz|jaź
    jedwabnik|jeleń|jeleń szlachetny|jemiołuszka|jenot|jerzyk|jesiotr|jeż europejski|jeżowiec|jeżozwierz
    kot|kaczątko|kaczę|kaczka|kaczka domowa|kaczka krzyżówka|kaczka piżmowa|kaczor|kaczuszka|kakadu|kałamarnica
    kameleon|kanarek|kangur|kangur rudy|kania|kapibara|kapucynka|karaluch|karp|kawia|kawia domowa|kawka|kijanka
    klacz|kleszcz|koala|kobra|kobra indyjska|kobra królewska|kociak|kociątko|kocię|kocur|kogut|koliber|komar
    kondor|konik morski|konik polny|koń|koń domowy|kormoran|kormoran czarny|kornik|kos|kot domowy|kot perski
    kot syjamski|koteczka|kotek|kotek perski|koza|kozica|kozica górska|kozioł|koziołek|koziorożec|koźlę|krab
    krab pustelnik|kraska|kret|krewetka|krokodyl|krokodyl nilowy|krowa|krowa morska|króliczek|królik
    królik domowy|krówka|kruk|krzyżówka|kuc|kucyk|kukułka|kuna|kuna domowa|kuna leśna|kura|kura domowa|kurczak
    kuropatwa
    lew|labrador|lama|lampart|lancetnik|langusta|legwan|lemur|lemur katta|leniwiec|leopard|leszcz
    lew afrykański|lew morski|likaon|lin|lis|lis polarny|lis pospolity|lis pustynny|lis rudy|lisek|lisica|lori
    lwiątko|lwica
    łoś|łabędź|łabędź krzykliwy|łabędź niemy|łania|łasica|łosoś|łosoś atlantycki|łoszak|łuskowiec
    mysz|makak|makrela|maltańczyk|małpa|małpka|małż|mamba|mamba czarna|mamba zielona|mamut|manat|mangusta|manta
    mątwa|meduza|mewa|mewa śmieszka|minóg|modliszka|mops|mors|mors arktyczny|morświn|motyl|motyl nocny|mrówka
    mrówkojad|mrówkolew|mucha|mucha domowa|mucha owocówka|mucha tse-tse|muflon|muł|mysikrólik|mysz domowa
    mysz polna|myszka|myszołów
    niedźwiedź|nandu|narwal|neonka|niedźwiadek|niedźwiedzica|niedźwiedź brunatny|niedźwiedź grizzly
    niedźwiedź polarny|nietoperz|norka|nornica|nosacz|nosorożec|nosorożec biały|nosorożec czarny|nutria
    owca|ocelot|ogier|okapi|okoń|omułek|opos|orangutan|orangutan borneański|orka|orlik|orzeł|orzeł bielik
    orzeł morski|orzeł przedni|orzesznica|osa|osioł|osiołek|ostronos|ostryga|ostrygojad|oślica|ośmiornica|owad
    owca domowa|owczarek|owczarek belgijski|owczarek niemiecki|owczarek podhalański|owczarek szkocki|owocówka
    pies|pająk|pająk krzyżak|pająk ptasznik|pancernik|panda|panda mała|panda ruda|panda wielka|pantera
    pantera czarna|pantera śnieżna|papuga|papuga ara|papuga falista|papuga kakadu|papużka|papużka falista
    pasikonik|paszkot|patyczak|paw|pawian|pchła|pelikan|perkoz|perliczka|piegża|pies domowy|piesek
    piesek preriowy|piesiec|pijawka|pingwin|pingwin cesarski|pingwin królewski|pirania|pisklę|pliszka|pluskwa
    płaszczka|płetwal|płetwal błękitny|płoć|płotka|pływak żółtobrzeżek|prętnik|prosiak|prosię|przegrzebek
    przepiórka|pstrąg|pszczoła|pszczoła miodna|ptak|ptasznik|puchacz|pudel|puma|pustułka|pyton|pyton królewski
    ryba|rak|raniuszek|rekin|rekin biały|rekin młot|rekin wielorybi|renifer|ropucha|rosomak|rozgwiazda|rudzik
    rusałka|rusałka pawik|rybitwa|ryjówka|ryś|ryś euroazjatycki|rzekotka|rzekotka drzewna
    słoń|salamandra|sandacz|sardynka|sarna|serwal|sęp|sikora|sikora bogatka|sikora modra|sikorka
    sikorka bogatka|skalar|skorek|skorpion|skorpion cesarski|skowronek|skunks|skunks zwyczajny|słoń afrykański
    słoń azjatycki|słoń indyjski|słoń morski|słowik|słowik szary|smok z Komodo|sokół|sokół wędrowny|sowa
    sowa śnieżna|sowa uszata|sójka|sówka|sroczka|sroka|stonoga|struś|struś afrykański|stynka|sum|surykatka
    szakal|szarańcza|szczeniak|szczupak|szczur|szczur wędrowny|szczurek|szczypawka|szerszeń|szerszeń europejski
    sznaucer|szop|szop pracz|szpak|szprot|szympans|szynszyla
    ślimak|śledź|śledź atlantycki|ślimak afrykański|ślimak ogrodowy|ślimak winniczek|świergotek|świerszcz
    świnia|świnia domowa|świnka|świnka morska|świstak
    tygrys|tapir|tarantula|tarantula ukraińska|tasiemiec|tchórz|tchórz zwyczajny|tchórzofretka|terier|termit
    traszka|truteń|trzmiel|tukan|tukan wielki|tuńczyk|tuńczyk błękitnopłetwy|tur|turbot|tygrys bengalski
    tygrys syberyjski|tygrysica
    uchatka|ukleja|ukwiał|urial|uszatka|uszatka zwyczajna
    wilk|wałach|waran|waran z Komodo|warchlak|ważka|wąż|wąż boa|wąż zbożowy|wesz|wesz ludzka|węgorz|wielbłąd
    wielbłąd dwugarbny|wielbłąd jednogarbny|wieloryb|wieloryb grenlandzki|wiewiórka|wiewiórka pospolita
    wilk polarny|wilk szary|winniczek|wombat|wół|wrona|wrona siwa|wróbel|wróbel domowy|wróbelek
    wtyk amerykański|wydra|wydra morska
    zebra|zając|zając szarak|zaskroniec|zebra górska|zebra stepowa|zebu|zięba|zimorodek|złota orfa|złota ryba
    złota rybka|złotokret
    źrebak|źrebica|źrebię
    żaba|żaba moczarowa|żaba trawna|żaba wodna|żaba zielona|żarłacz|żarłacz biały|żbik|żmija|żmija zygzakowata
    żółw|żółw błotny|żółw grecki|żółw lądowy|żółw morski|żółw wodny|żółwik|żubr|żubr europejski|żuk|żuk gnojowy
    żuraw|żyrafa|żyrafa siatkowana
  `)
};

// Fruit and vegetables use familiar kitchen groupings.
export const fruit:Bank = {
  en:list(`
    apple|acai|açaí|acai berry|acerola|ackee|ambrosia apple|apricot|Asian pear|avocado
    banana|bergamot|bilberry|black currant|blackberry|blackcurrant|blood orange|blueberry|boysenberry
    breadfruit
    cherry|cacao|cantaloupe|cape gooseberry|carambola|cashew apple|cherimoya|cherry plum|chokeberry|chokecherry
    clementine|cloudberry|coconut|crab apple|crabapple|cranberry|currant|custard apple
    date|damson|damson plum|date plum|dewberry|dragon fruit|dragonfruit|durian
    elderberry
    fig|feijoa|finger lime|fuji apple
    grape|goji berry|golden apple|golden kiwi|gooseberry|grapefruit|green apple|green grape|greengage|guava
    hawthorn berry|honeyberry|honeycrisp apple|honeydew|honeydew melon|huckleberry
    jackfruit|jambul|Japanese plum|jujube
    kiwi|kaki|key lime|kiwi berry|kiwi fruit|kiwiberry|kiwifruit|kumquat
    lemon|lime|lingonberry|litchi|loganberry|longan|loquat|lychee
    mango|mandarin|mandarin orange|mangosteen|maracuja|medlar|melon|mirabelle|mirabelle plum|mulberry|muskmelon
    nectarine|nashi pear|navel orange
    orange|olive|oro blanco|oroblanco
    pear|papaya|passion fruit|passionfruit|paw paw|pawpaw|peach|persimmon|physalis|pineapple|pink grapefruit
    pitahaya|pitaya|plantain|plum|plumcot|pluot|pomegranate|pomelo|prickly pear|pummelo
    quince
    raspberry|rambutan|red apple|red currant|red grape|redcurrant|rose apple|rose hip|rosehip
    strawberry|salak|sapodilla|satsuma|sea buckthorn|sea buckthorn berry|serviceberry|sloe|sour cherry|soursop
    star apple|star fruit|starfruit|sugar apple|sweet cherry|sweet lime
    tangerine|tamarillo|tamarind|tangelo|tart cherry|tayberry
    ugli|ugli fruit
    watermelon|white currant|white grape|whitecurrant|wild cherry|wild strawberry|winter melon
    yellow plum|yellow watermelon|yuzu
  `),
  pl:list(`
    ananas|acai|açaí|acerola|agrest|agrest czerwony|agrest zielony|antonówka|arbuz|aronia|awokado
    banan|banan czerwony|bergamotka|biała porzeczka|borówka|borówka amerykańska|borówka brusznica
    borówka czarna|borówka kanadyjska|borówka leśna|borówka wysoka|brusznica|brzoskwinia
    cytryna|cytron|czarna jagoda|czarna porzeczka|czeremcha|czereśnia|czerwona porzeczka
    daktyl|dereń|dereń jadalny|durian|dzika róża
    feijoa|figa
    gruszka|granat|grapefruit|grejpfrut|grejpfrut czerwony|gruszka azjatycka|gruszka konferencja|guawa|gujawa
    hurma|hurma wschodnia
    jabłko|jabłko antonówka|jabłuszko|jagoda|jagoda goji|jagoda kamczacka|jagoda leśna|jarzębina|jeżyna
    kiwi|kaki|karambola|kawon|kiwano|klementynka|kokos|kumkwat
    limonka|liczi|liczi chińskie|lima|longan
    malina|malina moroszka|malinojeżyna|mandarynka|mango|mangostan|marakuja|melon|melon miodowy|miechunka
    miechunka peruwiańska|mini kiwi|minikiwi|mirabelka|morela|morwa|morwa biała|morwa czarna
    nektarynka|nieszpułka
    oliwka|opuncja|opuncja figowa|orzech kokosowy|owoc dzikiej róży|owoc granatu|owoc kaki|owoc smoka
    pomarańcza|papaja|papierówka|persymona|pigwa|pigwowiec|pitahaya|pitaja|pitaya|pomarańcza czerwona|pomelo
    porzeczka|porzeczka biała|porzeczka czarna|porzeczka czerwona|poziomka
    renkloda|rajskie jabłko|rambutan|rokitnik|różowy grejpfrut
    smoczy owoc|salak|satsuma|słodka limonka|słodka pomarańcza|szara reneta|szaron
    śliwka|śliwka mirabelka|śliwka renkloda|śliwka węgierka|świdośliwa
    truskawka|tamarillo|tangelo|tarnina
    wiśnia|węgierka|winogrona|winogrono|winogrono czerwone|winogrono zielone|wiśnia pospolita
    yuzu
    żurawina|żółta śliwka|żurawina wielkoowocowa
  `)
};

export const vegetable:Bank = {
  en:list(`
    asparagus|acorn squash|alfalfa sprouts|amaranth|artichoke|arugula|asparagus bean|aubergine
    broccoli|baby carrot|baby corn|bamboo shoot|bamboo shoots|bean|bean sprouts|beans|beet|beetroot|bell pepper
    bitter gourd|bitter melon|black bean|black beans|bok choy|broad bean|broad beans|broccolini|Brussel sprouts
    Brussels sprout|Brussels sprouts|butter lettuce|butterhead lettuce|butternut squash
    carrot|cabbage|capsicum|carrots|cassava|cauliflower|celeriac|celery|chard|chayote|cherry tomato|chickpea
    chickpeas|chicory|chili|chili pepper|chilli|chilli pepper|Chinese cabbage|chive|chives|collard greens
    collards|corn|corn on the cob|courgette|cress|crookneck squash|cucumber
    daikon|daikon radish|dandelion greens|dill
    eggplant|edamame|endive|escarole
    fennel|fava bean|fava beans|Florence fennel|French bean|French beans
    garlic|garbanzo bean|garden cress|garden pea|garden peas|garlic chives|gherkin|ginger|gourd|green bean
    green beans|green cabbage|green onion|green onions|green pea|green peas|green pepper
    horseradish|habanero|haricot bean|hot pepper
    iceberg|iceberg lettuce
    jalapeno|jalapeño|jalapeno pepper|jalapeño pepper|Jerusalem artichoke|jicama
    kale|kelp|kidney bean|kidney beans|kohlrabi
    lettuce|lamb's lettuce|leaf lettuce|leek|leeks|lentil|lentils|lima bean|lima beans|long bean|lotus root
    maize|mache|mâche|mangetout|marrow|mizuna|mung bean|mung beans|mustard greens
    napa cabbage|navy bean|new potato
    onion|okra|onions
    potato|pak choi|pak choy|parsley|parsley root|parsnip|pea|pearl onion|peas|pepper|peppers|pinto bean
    pinto beans|poblano pepper|potatoes|pumpkin|purple cabbage
    radish|radicchio|red bell pepper|red cabbage|red lentils|red onion|red pepper|red potato|rhubarb|rocket
    romaine|romaine lettuce|romanesco|runner bean|runner beans|rutabaga
    spinach|salsify|savoy cabbage|scallion|shallot|snap pea|snow pea|sorrel|soy bean|soybean|soybeans
    spaghetti squash|spring onion|spring onions|sprouts|squash|string bean|string beans|sugar snap pea
    summer squash|swede|sweet corn|sweet pepper|sweet potato|sweetcorn|Swiss chard
    tomato|taro|tatsoi|tomatillo|tomatoes|turnip|turnips
    watercress|wasabi|water chestnut|wax bean|white cabbage|white onion|white potato|winter squash
    yam|yams|yellow bell pepper|yellow onion|yellow pepper|yellow squash
    zucchini
  `),
  pl:list(`
    burak|bakłażan|batat|bataty|biała cebula|biała fasola|biała kapusta|biała rzodkiew|białe szparagi|boćwina
    botwina|botwinka|bób|brokuł|brokuł włoski|brokuły|brukiew|brukselka|burak czerwony|burak ćwikłowy
    cebula|cebula biała|cebula czerwona|cebula dymka|chili|chilli|chrzan|chrzan pospolity|ciecierzyca|cieciorka
    cukinia|cykoria|czarna fasola|czarna rzepa|czerwona cebula|czerwona fasola|czerwona kapusta
    czerwona papryka|czerwona soczewica|czosnek|czosnek niedźwiedzi|czosnek pospolity
    dynia|daikon|dymka|dynia hokkaido|dynia makaronowa|dynia piżmowa|dynia zwyczajna
    edamame|endywia
    fasola|fasola biała|fasola czerwona|fasola jaś|fasola szparagowa|fasolka|fasolka szparagowa|fenkuł
    groch|groch cukrowy|groch zielony|groszek|groszek cukrowy|groszek zielony
    imbir|imbir lekarski
    jarmuż|jalapeno|jalapeño|jarmuż włoski
    kapusta|kabaczek|kalafior|kalafior romanesco|kalarepa|kapusta biała|kapusta brukselska|kapusta chińska
    kapusta czerwona|kapusta głowiasta|kapusta kiszona|kapusta pekińska|kapusta włoska|karczoch|kartofel|kiełki
    koper|koper ogrodowy|koper włoski|koperek|korniszon|korzeń pietruszki|kukurydza
    marchew|maniok|marchew zwyczajna|marchewka|młoda kapusta|młoda marchewka|młody ziemniak
    nać pietruszki|nać selera|natka pietruszki
    ogórek|oberżyna|ogórek gruntowy|ogórek kiszony|ogórek konserwowy|ogórek szklarniowy|ogórek zielony|okra
    pomidor|pak choi|papryczka|papryczka chili|papryka|papryka chili|papryka czerwona|papryka ostra
    papryka zielona|papryka żółta|pasternak|patison|pietruszka|pietruszka korzeniowa|pietruszka naciowa
    pietruszka zwyczajna|pomidor koktajlowy|pomidor malinowy|pomidorek koktajlowy|por|pyra
    rzodkiewka|rabarbar|roszponka|rukola|rzepa|rzepa czarna|rzeżucha|rzodkiew|rzodkiew biała|rzodkiew czarna
    sałata|sałata lodowa|sałata masłowa|sałata rzymska|seler|seler korzeniowy|seler naciowy|słodka papryka
    słodki ziemniak|soczewica|soja|szalotka|szczaw|szczypior|szczypiorek|szparag|szparagi|szpinak
    szpinak zwyczajny
    taro|topinambur|tykwa
    wężymord|włoska kapusta
    ziemniak|zielona cebulka|zielona fasolka|zielona fasolka szparagowa|zielona papryka|zielona sałata
    zielona soczewica|zielone szparagi|zielony groszek|zielony ogórek|ziemniaki
    żółta fasolka szparagowa|żółta papryka|żółty pomidor
  `)
};

export const profession:Bank = {
  en:list(`
    actor|accountant|acrobat|actress|actuary|administrator|advertiser|agent|air traffic controller
    airline pilot|ambulance driver|anaesthetist|analyst|anesthesiologist|animator|anthropologist|antique dealer
    arborist|archaeologist|archeologist|architect|archivist|army officer|art director|art teacher|artisan
    artist|assistant|astronaut|astronomer|athlete|attorney|auctioneer|audiologist|author|auto mechanic
    baker|babysitter|ballerina|ballet dancer|bank teller|banker|barber|barista|barmaid|barman|barrister
    bartender|baseball player|basketball player|bassist|beautician|beekeeper|bellhop|bin man|binman|biologist
    blacksmith|blogger|bodyguard|bookkeeper|bookseller|botanist|bouncer|boxer|brewer|bricklayer|broadcaster
    broker|builder|bus conductor|bus driver|business owner|businessman|businesswoman|busker|butcher
    chef|cab driver|cabin crew|cabinetmaker|call center agent|camera operator|cameraman|captain|car mechanic
    car salesman|cardiologist|caregiver|carer|caretaker|carpenter|cartographer|cartoonist|cashier|caterer
    chauffeur|chemist|chimney sweep|chiropractor|choreographer|civil engineer|civil servant|cleaner|clerk|clown
    coach|coach driver|cobbler|coder|columnist|comedian|composer|computer programmer|computer scientist
    conductor|construction worker|consultant|contractor|cook|cop|copywriter|coroner|costume designer|counsellor
    counselor|courier|cowboy|crane operator|critic|curator|custodian
    doctor|dancer|data analyst|data scientist|decorator|delivery driver|dental assistant|dental hygienist
    dentist|dermatologist|designer|detective|developer|dietician|dietitian|diplomat|director|disc jockey
    dishwasher|diver|DJ|dog groomer|dog walker|doorman|draftsman|dressmaker|driver|driving instructor|drummer
    engineer|ecologist|economist|editor|educator|electrical engineer|electrician|emergency medical technician
    EMT|engine driver|English teacher|engraver|entertainer|entrepreneur|environmental scientist|estate agent
    event planner|examiner|executive|explorer|exterminator|eye doctor
    farmer|factory worker|fashion designer|film director|film maker|filmmaker|financial advisor|fire fighter
    firefighter|fireman|fisher|fisherman|fitness instructor|flight attendant|flight engineer|florist
    football coach|football player|footballer|forester|forklift driver|forklift operator|freelancer
    fruit picker|furniture maker
    gardener|game designer|game developer|garbage collector|garbage man|garbage truck driver|garbageman|general
    general practitioner|geographer|geologist|glazier|goldsmith|golfer|government official|graphic designer
    grocer|groomer|groundskeeper|guard|guide|guitarist|gym teacher|gymnast|gynaecologist|gynecologist
    hairdresser|hair stylist|hairstylist|handyman|head chef|headmaster|health worker|historian|hockey player
    host|hostess|hotel manager|hotel receptionist|housekeeper|human resources manager|hunter|hygienist
    instructor|ice cream seller|illustrator|industrial designer|influencer|inspector|insurance agent
    interior designer|interpreter|inventor|investigator|investment banker|ironworker|IT specialist
    IT technician
    journalist|jailer|janitor|jet pilot|jeweler|jeweller|jockey|joiner|judge|juggler|justice of the peace
    karate instructor|keyboardist|kindergarten teacher|kitchen assistant|kitchen porter|knitter
    lawyer|lab technician|laborer|labourer|landscape architect|landscaper|lecturer|legal assistant|librarian
    lifeguard|lift operator|linguist|lobbyist|locksmith|logger|lorry driver|lumberjack
    mechanic|machine operator|magician|mail carrier|mailman|make-up artist|makeup artist|manager
    marine biologist|marketing manager|martial artist|mason|massage therapist|masseur|masseuse|mathematician
    mayor|mechanical engineer|medic|medical assistant|merchant|meteorologist|microbiologist|midwife|milkman
    miller|miner|missionary|model|mortician|motorman|mover|movie director|movie star|musician
    nurse|nail technician|nanny|navigator|neurologist|news anchor|news reporter|notary|novelist|nutritionist
    optician|obstetrician|occupational therapist|office manager|office worker|officer|oncologist|opera singer
    operator|ophthalmologist|optometrist|orchestra conductor|organist|orthodontist|orthopedic surgeon|osteopath
    pilot|paediatrician|painter|palaeontologist|paleontologist|paralegal|paramedic|park ranger|pastor
    pastry chef|pediatrician|personal trainer|pharmacist|philosopher|photographer|physical therapist|physician
    physicist|physiotherapist|pianist|pizza chef|plasterer|plastic surgeon|plumber|poet|police chief
    police constable|police detective|police officer|police sergeant|policeman|policewoman|political scientist
    politician|post office worker|postal worker|postman|postwoman|potter|president|press officer|priest
    principal|printer|prison guard|prison officer|private investigator|producer|professional athlete|professor
    programmer|project manager|prosecutor|psychiatrist|psychoanalyst|psychologist|publisher
    quality engineer|quality inspector|quantity surveyor|quarry worker|quarterback
    reporter|race car driver|radio host|radiologist|railway worker|rancher|ranger|rapper|real estate agent
    realtor|receptionist|recruiter|referee|researcher|restaurant manager|retail worker|rock star|roofer|runner
    singer|sailor|salesman|salesperson|saleswoman|school bus driver|school teacher|scientist|screenwriter
    sculptor|seamstress|secretary|security guard|server|sheriff|shoemaker|shop assistant|shopkeeper
    ski instructor|soccer coach|soccer player|social worker|sociologist|software developer|software engineer
    soldier|solicitor|songwriter|sound engineer|speech therapist|sports coach|spy|steward|stewardess
    stockbroker|street cleaner|stuntman|stylist|surgeon|surveyor|swimmer|swimming instructor
    teacher|tailor|tattoo artist|tax advisor|tax collector|taxi cab driver|taxi driver|technician
    television presenter|teller|tennis player|test pilot|therapist|tile setter|tour guide|trader
    traffic officer|train conductor|train driver|trainer|translator|travel agent|truck driver|trucker|tutor
    TV host|TV presenter|typist
    undertaker|umpire|union representative|university professor|upholsterer|urban planner|urologist|usher
    vet|veterinarian|veterinary nurse|veterinary surgeon|videographer|violinist|vocalist|voice actor
    writer|waiter|waitress|warden|warehouse worker|watchmaker|weather forecaster|weatherman|web designer
    web developer|wedding planner|welder|window cleaner|winemaker|woodworker|wrestler
    X-ray tech|X-ray technician|xylophonist
    yoga instructor|yoga teacher|youth worker|YouTuber
    zookeeper|zoo keeper|zoologist
  `),
  pl:list(`
    aktor|administrator|administrator sieci|administratorka|adwokat|adwokatka|agent|agent nieruchomości
    agent ubezpieczeniowy|agentka|agronom|akrobata|akrobatka|aktorka|akustyk|ambasador|ambasadorka|analityczka
    analityk|analityk danych|analityk finansowy|anestezjolog|anestezjolożka|animator|animatorka|antropolog
    antykwariusz|aptekarka|aptekarz|archeolog|archeolożka|architekt|architekt krajobrazu|architekt wnętrz
    architektka|archiwista|archiwistka|artysta|artystka|astronauta|astronautka|astronom|asystent|asystentka
    automatyk|autor|autorka
    barman|badacz|badaczka|baletmistrz|baletnica|bankier|bankierka|barber|barista|baristka|barmanka|basista
    basistka|betoniarz|bibliotekarka|bibliotekarz|biolog|biolożka|biznesmen|bizneswoman|blacharz|bloger
    blogerka|bokser|bokserka|botanik|bramkarz|broker|brukarz|budowlaniec|budowniczy|burmistrz
    cukiernik|celniczka|celnik|ceramik|charakteryzator|charakteryzatorka|chemiczka|chemik|chirurg|chirurżka
    choreograf|choreografka|cieśla|cukierniczka|cyrkowiec|czyściciel
    dentysta|dekarz|dekorator|dekoratorka|dentystka|dermatolog|dermatolożka|detektyw|detektywka|deweloper
    diagnosta|didżej|dietetyczka|dietetyk|DJ|doker|doktor|doktorka|doradca|doradca finansowy|doradczyni
    dorożkarz|dostawca|dostawczyni|dozorca|dozorczyni|dramaturg|dróżnik|drukarz|drwal|dyplomata|dyplomatka
    dyrektor|dyrektorka|dyrygent|dyrygentka|dyspozytor|dyspozytorka|dziennikarka|dziennikarz|dźwiękowiec|dżokej
    dżokejka|dżudoka
    elektryk|edytor|edytorka|egzaminator|egzaminatorka|ekolog|ekolożka|ekonomista|ekonomistka|ekspedient
    ekspedientka|ekspedytor|elektromechanik|elektromonter|elektronik|elektrotechnik|elektryk samochodowy
    endokrynolog|energetyk
    fryzjer|farmaceuta|farmaceutka|farmer|farmerka|felczer|filmowiec|filolog|filolożka|filozof|filozofka
    finansista|fizjoterapeuta|fizjoterapeutka|fizyczka|fizyk|fizyk jądrowy|florysta|florystka|fotograf
    fotografka|fotoreporter|fryzjer damski|fryzjer męski|fryzjerka|futbolista
    górnik|garbarz|garncarz|geodeta|geodetka|geograf|geografka|geolog|geolożka|ginekolog|ginekolożka|gitarzysta
    gitarzystka|glazurnik|golarz|gospodarz|gospodyni|górniczka|graficzka|grafik|grafik komputerowy|groomer
    hydraulik|handlarz|handlowiec|harfista|harfistka|higienistka|higienistka stomatologiczna|historyczka
    historyk|hodowca|hodowczyni|hokeista|hokeistka|hostessa|hotelarka|hotelarz|hutnik
    informatyk|ilustrator|ilustratorka|iluzjonista|iluzjonistka|informatyczka|inspektor|inspektorka|instruktor
    instruktor jazdy|instruktorka|internista|internistka|inwestor|inżynier|inżynier budownictwa|inżynierka
    jubiler|jeździec|językoznawca|językoznawczyni|jubilerka|jurysta
    kucharz|kamerzysta|kamerzystka|kanalarz|kapitan|kapłan|kardiolog|kardiolożka|kasjer|kasjerka|kaskader
    kaskaderka|kelner|kelnerka|kierowca|kierowca autobusu|kierowca ciężarówki|kierowca rajdowy
    kierowca taksówki|kierowca tira|kierowca zawodowy|kierowczyni|kierowniczka|kierownik|kolarka|kolarz
    kolejarka|kolejarz|komik|kominiarz|komisarz|komornik|kompozytor|kompozytorka|konduktor|konduktorka
    konserwator|konstruktor|konsultant|kontroler|kontroler lotów|korektor|korektorka|korepetytor|kosmetyczka
    kosmonauta|kosmonautka|koszykarka|koszykarz|kowal|krawcowa|krawiec|ksiądz|księgarka|księgarz|księgowa
    księgowy|kucharka|kurier|kurierka|kwiaciarka|kwiaciarz
    lekarz|laborant|laborantka|lakiernik|laryngolog|lekarka|lekarz dentysta|lekarz rodzinny|lekarz weterynarii
    lektor|lektorka|leśniczy|leśnik|listonosz|listonoszka|logistyk|logopeda|logopedka|lotnik|lutnik
    łyżwiarka|łyżwiarz
    murarz|magazynier|magazynierka|makler|malarka|malarz|manager|marynarz|masażysta|masażystka|maszynista
    maszynistka|matematyczka|matematyk|mechanik|mechanik samochodowy|medyk|menadżer|menedżer|menedżerka
    metalurg|meteorolog|meteorolożka|mikrobiolog|minister|ministra|mistrz ceremonii|mistrz kuchni|mleczarz
    młynarz|model|modelka|monter|monterka|motornicza|motorniczy|muzyk|myśliwy
    nauczyciel|narciarka|narciarz|nauczyciel angielskiego|nauczyciel historii|nauczyciel języka polskiego
    nauczyciel matematyki|nauczyciel polskiego|nauczyciel WF|nauczycielka|nauczycielka angielskiego
    nauczycielka matematyki|naukowczyni|naukowiec|negocjator|negocjatorka|neurochirurg|neurolog|niania
    notariusz|notariuszka|nurek
    ogrodnik|obuwnik|oceanograf|ochroniarka|ochroniarz|oficer|ogrodniczka|okulista|okulistka|onkolog|operator
    operator dźwigu|operator kamery|operator koparki|operatorka|opiekun|opiekunka|opiekunka do dzieci|optyk
    ordynator|organista|organistka|ornitolog|ortodonta|ortodontka|ortopeda
    piekarz|palacz|pasterz|pastor|pedagog|pedagożka|pediatra|pediatrka|perkusista|perkusistka|pianista
    pianistka|piekarka|pielęgniarka|pielęgniarz|pilarz|pilot|pilot samolotu|pilotka|piłkarka|piłkarz
    piłkarz nożny|piłkarz ręczny|piosenkarka|piosenkarz|pisarka|pisarz|plastyczka|plastyk|pływaczka|pływak
    poeta|poetka|policjant|policjantka|polityczka|polityk|polonista|polonistka|położna|portier|portierka|poseł
    posłanka|pośrednik|pośrednik nieruchomości|pracownik biurowy|pracownik ochrony|pracownik socjalny
    prawniczka|prawnik|prezes|prezeska|prezydent|producent|producentka|profesor|profesorka|programista
    programista komputerowy|programistka|projektant|projektant mody|projektantka|projektantka mody|prokurator
    prokuratorka|przedsiębiorca|przedsiębiorczyni|przedstawiciel handlowy|przedszkolanka|przewodniczka
    przewodnik|psychiatra|psychiatrka|psycholog|psycholożka|psychoterapeuta|psychoterapeutka|pszczelarka
    pszczelarz
    rolnik|radca|radca prawny|radiolog|raper|raperka|ratowniczka|ratowniczka medyczna|ratownik
    ratownik medyczny|ratownik wodny|recepcjonista|recepcjonistka|redaktor|redaktorka|reporter|reporterka
    reżyser|reżyserka|robotnica|robotnik|rolniczka|rybak|rysowniczka|rysownik|rzemieślnik|rzeźbiarka|rzeźbiarz
    rzeźnik
    strażak|sanitariusz|sanitariuszka|saper|scenarzysta|scenarzystka|scenograf|scenografka|sekretarka|sekretarz
    sędzia|sędzia piłkarski|sędzia sportowy|siatkarka|siatkarz|sklepikarka|sklepikarz|skrzypaczka|skrzypek
    socjolog|socjolożka|spawacz|spawaczka|spedytor|spiker|spikerka|sportowiec|sportsmenka|sprzątacz|sprzątaczka
    sprzedawca|sprzedawczyni|steward|stewardesa|stolarz|stolarz meblowy|stomatolog|stomatolożka|strażaczka
    strażniczka|strażnik|strażnik miejski|strażnik więzienny|stylista|stylistka|szatniarka|szatniarz
    szef kuchni|szefowa kuchni|szewc|szklarz|szkoleniowiec|szofer|szwaczka
    ślusarz|śledczy|śmieciarz|śpiewaczka|śpiewak
    taksówkarz|taksówkarka|tancerka|tancerz|tapicer|tatuażysta|tatuażystka|technik|technik informatyk|technolog
    telemarketer|telemarketerka|tenisista|tenisistka|terapeuta|terapeutka|tester|testerka|tłumacz|tłumaczka
    tokarz|traktorzysta|trener|trener personalny|trenerka|treser|treserka|trębacz|tynkarz
    urzędnik|ubezpieczyciel|uczona|uczony|urbanista|urbanistka|urolog|urolożka|urzędniczka
    weterynarz|wartownik|weterynarka|wędliniarz|windykator|wiolonczelista|wiolonczelistka|witrażysta|wizażysta
    wizażystka|właściciel firmy|wodzirej|wojskowy|wokalista|wokalistka|woźna|woźnica|woźny|wójt|wulkanizator
    wychowawca|wychowawczyni|wydawca|wydawczyni|wykładowca|wykładowczyni
    zegarmistrz|zakonnica|zakonnik|zaopatrzeniowiec|zapaśniczka|zapaśnik|zarządca|zawodniczka|zawodnik|zbrojarz
    zdun|zecer|zielarka|zielarz|złotniczka|złotnik|zoolog|zoolożka|związkowiec
    żołnierz|żandarm|żeglarka|żeglarz|żołnierka|żongler|żonglerka|żużlowiec
  `)
};

export const name:Bank = {
  en:list(`
    Alice|Aaron|Abbey|Abbie|Abby|Abdul|Abe|Abel|Abigail|Abraham|Abram|Ada|Adalyn|Adam|Addison|Adelaide|Adele
    Adeline|Adelyn|Adrian|Adriana|Adrianna|Adrianne|Adrienne|Agnes|Ahmad|Ahmed|Aidan|Aiden|Aimee|Aisha|Al
    Alaina|Alan|Alana|Albert|Alberta|Alec|Alejandra|Alessandra|Alex|Alexa|Alexander|Alexandra|Alexandria|Alexis
    Alfie|Alfred|Ali|Alicia|Alisha|Alison|Alistair|Allan|Allen|Allison|Ally|Alma|Alvin|Alyssa|Amanda|Amara
    Amber|Amelia|Amira|Amos|Amy|Anastasia|Andre|Andrea|Andrei|Andrew|Andy|Angela|Angelina|Angie|Anita|Ann|Anna
    Annabel|Annabelle|Annalise|Anne|Annette|Annie|Anthony|Antonia|Antonio|Anya|April|Arabella|Archer|Archie|Ari
    Aria|Ariana|Ariel|Arlo|Arnold|Arthur|Ash|Asher|Ashleigh|Ashley|Audrey|August|Augusta|Austin|Autumn|Ava
    Avery|Axel|Ayla
    Ben|Bailey|Barb|Barbara|Barney|Barry|Bart|Bartholomew|Bea|Beatrice|Beatrix|Beau|Beckett|Becky|Bella|Belle
    Benjamin|Benji|Bennett|Benny|Bentley|Bernard|Beth|Bethan|Bethany|Betsy|Betty|Beverly|Bianca|Bill|Billie
    Billy|Blake|Bob|Bobby|Bonnie|Brad|Bradley|Brandon|Brandy|Brenda|Brendan|Brent|Brett|Brian|Briana|Brianna
    Bridget|Brielle|Brigitte|Brody|Brooke|Brooklyn|Bruce|Bryan|Bryson|Byron
    Charlie|Caden|Cain|Caitlin|Caleb|Callie|Callum|Calvin|Cam|Cameron|Camille|Candace|Cara|Carl|Carla|Carlos
    Carly|Carmen|Carol|Caroline|Carolyn|Carrie|Carter|Casey|Caspian|Cass|Cassandra|Cassidy|Cassie|Catherine
    Cathy|Cecil|Cecilia|Celia|Chad|Chandler|Charles|Charlotte|Chase|Chelsea|Chelsie|Cheryl|Chester|Cheyenne
    Chloe|Chris|Christian|Christina|Christine|Christopher|Claire|Clara|Clare|Clark|Claude|Claudia|Clayton
    Clement|Clementine|Clifford|Clint|Cody|Cole|Colin|Colleen|Colton|Connie|Connor|Conor|Constance|Cooper|Cora
    Corey|Cory|Courtney|Craig|Crystal|Curtis|Cynthia
    David|Daisy|Dakota|Dale|Damian|Damien|Dan|Dana|Dani|Daniel|Daniela|Daniella|Danielle|Danny|Daphne|Darcy
    Daria|Darlene|Darren|Darryl|Daryl|Dave|Dean|Deb|Debbie|Deborah|Debra|Declan|Delia|Delilah|Denise|Dennis
    Denzel|Derek|Derrick|Desmond|Devon|Dexter|Diana|Diane|Diego|Dinah|Dolores|Dominic|Dominique|Don|Donald
    Donna|Dora|Dorothy|Doug|Douglas|Drew|Duane|Duncan|Dustin|Dwayne|Dylan
    Emma|Ed|Eddie|Eden|Edgar|Edie|Edith|Edmund|Edna|Edward|Edwin|Elaine|Eleanor|Elena|Eli|Eliana|Elias|Elijah
    Elin|Elisa|Elise|Eliza|Elizabeth|Ella|Ellen|Ellie|Elliot|Elliott|Elly|Elodie|Eloise|Elsa|Elsie|Emilia|Emily
    Emmanuel|Emmett|Enzo|Eric|Erica|Erik|Erin|Ernest|Ernie|Esme|Esther|Ethan|Ethel|Eugene|Eugenia|Eva|Evan|Eve
    Evelyn|Everly|Ewan|Ezra
    Frank|Faith|Fanny|Fay|Faye|Felicia|Felicity|Felix|Fergus|Fern|Fernando|Finlay|Finley|Finn|Fiona|Flora
    Florence|Floyd|Flynn|Frances|Francesca|Francis|Frankie|Fraser|Fred|Freda|Freddie|Frederick|Freeman|Freya
    Frida
    Grace|Gabe|Gabriel|Gabriella|Gabrielle|Gail|Gale|Gareth|Gary|Gavin|Gemma|Geoff|Geoffrey|George|Georgia
    Georgina|Gerald|Gerard|Gia|Gilbert|Gill|Gillian|Gina|Ginny|Gladys|Glen|Glenn|Gloria|Gordon|Gracie|Graeme
    Graham|Grant|Grayson|Greg|Gregory|Greta|Greyson|Gus|Guy|Gwen|Gwendolyn
    Henry|Hailey|Haley|Hallie|Hamish|Hank|Hannah|Harley|Harmony|Harold|Harper|Harriet|Harrison|Harry|Harvey
    Hassan|Hayden|Hayley|Hazel|Heath|Heather|Hector|Heidi|Helen|Helena|Henrietta|Hermione|Hilary|Hillary|Holly
    Hope|Howard|Hugh|Hugo|Hunter|Hussein
    Isabella|Ian|Ida|Idris|Imogen|India|Ingrid|Iona|Ira|Irene|Iris|Irwin|Isaac|Isabel|Isabelle|Isaiah|Isla
    Isobel|Ivan|Ivy|Izzy
    John|Jack|Jackie|Jackson|Jaclyn|Jacob|Jacqueline|Jacques|Jade|Jaden|Jaime|Jake|James|Jamie|Jan|Jane|Janet
    Janice|Janine|Jasmine|Jason|Jasper|Javier|Jaxon|Jay|Jayce|Jayden|Jean|Jeanette|Jeff|Jeffrey|Jen|Jenna
    Jennifer|Jenny|Jensen|Jeremy|Jerry|Jess|Jesse|Jessica|Jessie|Jesus|Jill|Jillian|Jim|Jimmy|Jo|Joan|Joanna
    Jodie|Jody|Joe|Joel|Joey|Johnathan|Johnny|Jon|Jonah|Jonas|Jonathan|Jordan|Jose|Joseph|Josephine|Josh|Joshua
    Josiah|Josie|Joy|Joyce|Jude|Judith|Judy|Jules|Julia|Julian|Julie|Juliet|Juliette|Julius|June|Justin
    Kate|Kai|Kara|Karen|Karl|Katelyn|Katherine|Kathleen|Kathryn|Kathy|Katie|Katrina|Kay|Kayden|Kayla|Kaylee
    Kayleigh|Keanu|Keegan|Keira|Keith|Kelly|Kelsey|Ken|Kendall|Kendrick|Kennedy|Kenneth|Kenny|Kerry|Kevin|Kiara
    Kieran|Kim|Kimberly|Kingston|Kira|Kirsten|Kitty|Knox|Kobe|Kristen|Kristin|Kristina|Kristy|Kurt|Kyle|Kylie
    Lucy|Lana|Lance|Landon|Larry|Laura|Laurel|Lauren|Laurie|Lawrence|Layla|Leah|Leanne|Lee|Leila|Len|Lena|Lenny
    Leo|Leon|Leonard|Leslie|Levi|Lewis|Lexi|Lexie|Liam|Lila|Lillian|Lilly|Lily|Lina|Lincoln|Linda|Lionel|Lisa
    Liz|Liza|Lizzie|Lizzy|Lloyd|Logan|Lois|Lola|Lorenzo|Lottie|Lou|Louis|Louisa|Louise|Luca|Lucas|Lucia|Lucian
    Lucille|Luisa|Luke|Luna|Lydia|Lynn|Lynne
    Michael|Mabel|Mack|Mackenzie|Maddi|Maddie|Maddison|Madeleine|Madeline|Madelyn|Madison|Mae|Maeve|Maggie
    Maisie|Malcolm|Mandy|Manuel|Marcus|Margaret|Maria|Mariah|Marian|Marie|Mario|Marion|Mark|Marley|Martha
    Martin|Marty|Marvin|Mary|Mason|Mateo|Mathew|Matilda|Matt|Matthew|Max|Maxine|Maxwell|Maya|Meg|Megan|Meghan
    Melanie|Melinda|Melissa|Meredith|Mia|Michelle|Miguel|Mika|Mike|Mila|Miles|Millie|Milo|Minnie|Miranda|Miriam
    Mitch|Mitchell|Mohammad|Mohammed|Molly|Monica|Morgan|Moses|Muhammad|Myles|Myra
    Noah|Nadia|Nancy|Naomi|Natalia|Natalie|Nate|Nathan|Nathaniel|Ned|Neil|Nell|Nellie|Nelson|Niall|Niamh
    Nicholas|Nick|Nicki|Nickolas|Nicky|Nicola|Nicole|Nigel|Nikita|Nikki|Nina|Noel|Nolan|Nora|Norah|Norman
    Oliver|Oakley|Olive|Olivia|Olivier|Ollie|Omar|Opal|Ophelia|Orlando|Oscar|Otis|Otto|Owen
    Peter|Pablo|Paige|Pam|Pamela|Paris|Parker|Pat|Patricia|Patrick|Patti|Patty|Paul|Paula|Pearl|Penelope|Penny
    Percy|Pete|Peyton|Phil|Philip|Phillip|Phoebe|Pierre|Piper|Polly|Poppy|Preston|Prince|Priscilla|Priya
    Queenie|Quentin|Quincy|Quinn|Quinton
    Rose|Rachael|Rachel|Rafael|Ralph|Randy|Raphael|Raven|Ray|Raymond|Rebecca|Rebekah|Reece|Reed|Reese|Regina
    Reginald|Rhiannon|Rhonda|Rhys|Ricardo|Richard|Richie|Rick|Ricky|Riley|Rita|Rob|Robbie|Robert|Robin|Robyn
    Roger|Roman|Ron|Ronald|Ronnie|Rory|Rosa|Rosalie|Rosemary|Rosie|Ross|Rowan|Roy|Ruby|Rupert|Russ|Russell|Ruth
    Ryan|Ryder
    Sarah|Sabrina|Sadie|Sally|Sam|Samantha|Samuel|Sandra|Sandy|Sara|Sasha|Saul|Savannah|Scarlet|Scarlett|Scott
    Sean|Sebastian|Seraphina|Serena|Seth|Shane|Shania|Shannon|Sharon|Shaun|Shawn|Sheila|Shelby|Shelley|Sherry
    Sheryl|Sidney|Sienna|Silas|Silvia|Simon|Simone|Sky|Skylar|Sofia|Sonia|Sophia|Sophie|Spencer|Stacey|Stacy
    Stanley|Stefan|Stella|Stephanie|Stephen|Steve|Steven|Stewart|Stuart|Sue|Summer|Susan|Susie|Suzanne|Sydney
    Sylvia
    Tom|Tabitha|Tamara|Tammy|Tanya|Tara|Taylor|Ted|Teddy|Terence|Teresa|Terrence|Terri|Terry|Tess|Tessa|Theo
    Theodore|Theresa|Thomas|Tia|Tiffany|Tim|Timothy|Tina|Tobias|Toby|Todd|Tommy|Tony|Tori|Tracey|Tracy|Travis
    Trevor|Tristan|Troy|Tucker|Ty|Tyler|Tyson
    Ulrich|Ulysses|Uma|Una|Uri|Ursula
    Victoria|Val|Valerie|Vanessa|Vera|Veronica|Vicky|Victor|Vince|Vincent|Viola|Violet|Virginia|Vivian|Vivienne
    William|Wade|Wallace|Walter|Wanda|Warren|Wayne|Wendy|Wesley|Wilbur|Will|Willard|Willow|Wilma|Wilson|Winnie
    Winston|Wren|Wyatt
    Xander|Xavier|Xena|Ximena
    Yan|Yara|Yasmin|Yasmine|Yolanda|Yuri|Yusuf|Yvette|Yvonne
    Zoe|Zac|Zach|Zachariah|Zachary|Zachery|Zack|Zahra|Zain|Zander|Zane|Zara|Zayn|Zeke|Zelda|Zion|Zoë|Zoey
  `),
  pl:list(`
    Anna|Ada|Adam|Adaś|Adela|Adelajda|Adolf|Adrian|Adriana|Adrianna|Aga|Agata|Agatka|Agniesia|Agnieszka|Agusia
    Ala|Alan|Albert|Albertina|Albin|Aldona|Aleks|Aleksander|Aleksandra|Aleksja|Aleksy|Alex|Alfred|Alicja|Alina
    Alojzy|Amadeusz|Amalia|Ambroży|Amelia|Amelka|Anastazja|Anastazy|Anatol|Andrzej|Andrzejek|Andzia|Andżelika
    Aneta|Anetka|Anetta|Angelika|Ania|Aniela|Anielka|Anita|Anka|Antek|Antoni|Antonina|Antosia|Antoś|Anusia
    Anżelika|Arek|Ariel|Arkadiusz|Arkady|Arleta|Armin|Arnold|Artur|Asia|August|Augustyn|Augustyna|Aurelia
    Aureliusz
    Barbara|Balbina|Baltazar|Bartek|Bartłomiej|Bartosz|Bartuś|Basia|Baśka|Beata|Beatka|Benedykt|Beniamin
    Berenika|Bernadeta|Bernadetta|Bernard|Bernardyna|Bianka|Blanka|Błażej|Bogdan|Bogna|Bogumił|Bogumiła
    Bogusław|Bogusława|Boguś|Boguśka|Bolek|Bolesław|Borys|Borysław|Bożena|Bożenka|Bożenna|Bożydar|Bożysław
    Brajan|Bronisław|Bronisława|Bruno|Brygida
    Cezary|Cecylia|Cecylka|Celestyn|Celestyna|Celina|Celinka|Cezar|Cyprian|Cyryl|Czarek|Czesiek|Czesio|Czesław
    Czesława|Cześka
    Dorota|Dagmara|Dagna|Damian|Daniel|Danka|Danusia|Danuta|Darek|Daria|Dariusz|Dawid|Dawidek|Denis|Diana
    Dionizy|Dobrawa|Dobromiła|Dobromir|Dobrosław|Dobrosława|Dominik|Dominika|Donald|Donata|Dora|Dorian|Dorotka
    Dymitr|Dżesika
    Ewa|Edek|Edmund|Edward|Edyta|Edytka|Ela|Eliana|Eliza|Elka|Elwira|Elżbieta|Elżunia|Emanuel|Emanuela|Emil
    Emilia|Emilka|Emma|Erazm|Ernest|Ernestyna|Eryk|Eryka|Eugenia|Eugeniusz|Eustachy|Euzebiusz|Ewelina|Ewelinka
    Ewka|Ewunia
    Filip|Fabian|Faustyna|Felek|Felicja|Feliks|Ferdynand|Filipek|Florian|Franciszek|Franciszka|Franek|Frania
    Franio|Fryderyk|Fryderyka
    Grzegorz|Gabi|Gabriel|Gabriela|Gabrysia|Gabryś|Gaja|Genek|Genowefa|Gerard|Gertruda|Gienia|Gloria|Gniewomir
    Gniewosz|Gosia|Gośka|Gracjan|Gracjana|Grażyna|Grażynka|Grzesiek|Grzesio|Grzesiu|Grześ|Gucio|Gustaw
    Hanna|Halina|Halinka|Hania|Hanka|Hela|Helena|Helenka|Heniek|Henio|Henryk|Henryka|Hieronim|Hilary|Honorata
    Hubert|Hugo
    Iga|Ida|Ignacy|Ignaś|Igor|Ilona|Inez|Inga|Irek|Irena|Ireneusz|Irenka|Irma|Irmina|Iwan|Iweta|Iwetta|Iwo
    Iwona|Iwonka|Iza|Izabela|Izabella|Izka|Izydor
    Jan|Jacek|Jacuś|Jadwiga|Jadzia|Jagna|Jagoda|Jagódka|Jagusia|Jakub|Jakubek|Janek|Janina|Janka|Janusz
    Jareczek|Jarek|Jaromir|Jarosław|Jarosława|Jasiek|Jasiu|Jasmina|Jaś|Jaśmina|Jeremi|Jerzy|Jerzyk|Jędrek
    Jędrzej|Joachim|Joanna|Joasia|Jola|Jolanta|Jowita|Józef|Józefa|Józefina|Józek|Józia|Józio|Judyta|Julcia
    Julek|Julia|Julian|Julianna|Julita|Juliusz|Julka|Jurek|Justyn|Justyna|Justynka
    Kasia|Kacper|Kacperek|Kaja|Kajetan|Kajtek|Kalina|Kamil|Kamila|Kamilka|Karina|Karol|Karolek|Karolina
    Karolinka|Kasieńka|Kasper|Kaśka|Katarzyna|Kazia|Kazik|Kazimiera|Kazimierz|Kinga|Kira|Klara|Klarysa|Klaudia
    Klaudiusz|Klemens|Klementyna|Konrad|Konstancja|Konstanty|Konstantyn|Kordelia|Kordian|Kornel|Kornelia|Kosma
    Krysia|Krystian|Krystyn|Krystyna|Krystynka|Krzychu|Krzysiek|Krzysio|Krzysztof|Krzyś|Ksawery|Ksenia|Kuba
    Kubuś
    Lena|Laura|Lech|Lechosław|Lenka|Leo|Leokadia|Leon|Leonard|Leonarda|Leonek|Leonia|Leonid|Leonora|Leopold
    Leosia|Leoś|Lesław|Leszek|Lidia|Lidka|Ligia|Lila|Lili|Liliana|Lilianna|Lilka|Longin|Lubomir|Lucjan|Lucyna
    Lucynka|Ludmiła|Ludomir|Ludwik|Ludwika|Luka
    Łukasz|Łucja|Łucjana|Łucjusz
    Maria|Maciej|Maciek|Maciuś|Magda|Magdalena|Magdalenka|Magdusia|Maja|Majeczka|Majka|Makary|Maks|Maksio
    Maksym|Maksymilian|Malina|Malwina|Malwinka|Małgorzata|Małgosia|Manuela|Marcel|Marcela|Marcelek|Marceli
    Marcelina|Marcin|Marcinek|Mareczek|Marek|Marian|Marianna|Marika|Mariola|Mariusz|Marlena|Marta|Martusia
    Martyna|Martynka|Maryla|Marylka|Marysia|Marysieńka|Marzanna|Marzena|Marzenka|Mateusz|Mateuszek|Matylda
    Maurycy|Melania|Mia|Michalina|Michał|Michałek|Michaś|Mieczysław|Mieczysława|Mieszko|Mietek|Mikołaj
    Mikołajek|Mila|Milan|Milena|Milenka|Miłek|Miłosz|Mira|Mirek|Mirka|Miron|Mirosław|Mirosława|Misia|Mojżesz
    Moniczka|Monika
    Natalia|Nadia|Nadzieja|Nastazja|Natalka|Natan|Nataniel|Natasza|Nel|Nela|Nikita|Nikodem|Nikola|Nikolas
    Nikoletta|Nikoś|Nina|Noe|Norbert|Norma
    Ola|Oktawia|Oktawian|Olaf|Olek|Oleńka|Olga|Olgierd|Olimpia|Oliver|Oliwia|Oliwier|Oliwka|Olka|Orfeusz|Oskar
    Otylia
    Paweł|Pamela|Patrycja|Patryk|Patryś|Paula|Paulina|Paulinka|Pawełek|Pelagia|Petra|Piotr|Piotrek|Piotruś|Pius
    Pola|Polcia|Przemek|Przemko|Przemysław
    Robert|Radek|Radomir|Radosław|Radosława|Radzisław|Rafał|Rafałek|Rajmund|Regina|Remek|Remigiusz|Renata
    Renatka|Renia|Rita|Robercik|Roch|Roksana|Roland|Roman|Romana|Romek|Romuald|Rozalia|Rozalka|Róża|Różyczka
    Rudolf|Rysiek|Rysio|Rysiu|Ryszard|Ryszarda|Ryś
    Szymon|Sabina|Salomea|Samanta|Samuel|Sandra|Sara|Seba|Sebastian|Sebastianek|Serafin|Sergiusz|Seweryn|Sława
    Sławek|Sławka|Sławomir|Sławomira|Sławosz|Sonia|Stanisław|Stanisława|Stasia|Stasiek|Stasio|Staszek|Staś
    Stefa|Stefan|Stefania|Stefek|Sylwan|Sylwek|Sylwester|Sylwia|Szczepan|Szymek|Szymuś
    Świętopełk|Świętosław
    Tomasz|Tadek|Tadeusz|Tadzio|Tamara|Tatiana|Tekla|Teodor|Teodora|Teofil|Teofila|Terenia|Teresa|Tereska
    Tobiasz|Tobiaszek|Tola|Tolek|Tomeczek|Tomek|Tomuś|Tosia|Tymek|Tymon|Tymoteusz|Tymuś
    Urszula|Ula|Uleńka|Ulka|Urban|Uriel|Ursula|Urszulka
    Vanessa|Victoria|Viola|Violetta
    Wojciech|Wacław|Wacława|Waldek|Waldemar|Walenty|Walentyna|Waleria|Wanda|Wandzia|Wawrzyniec|Wera|Werka
    Weronika|Weronisia|Weronka|Wiera|Wiesia|Wiesiek|Wiesław|Wiesława|Wiki|Wiktor|Wiktorek|Wiktoria|Wincenty
    Wiola|Wioleta|Wioletta|Wit|Witek|Witold|Wituś|Władek|Władysław|Władysława|Władzia|Władzio|Włodek
    Włodzimierz|Wojciecha|Wojtek|Wojtuś
    Zofia|Zbigniew|Zbychu|Zbysio|Zbysław|Zbyszek|Zbyś|Zdzich|Zdzisio|Zdzisław|Zdzisława|Zenek|Zenobia|Zenon
    Ziemowit|Zoja|Zosia|Zosieńka|Zośka|Zuza|Zuzanna|Zuzia|Zygfryd|Zygi|Zygmunt|Zyta
    Żaklina|Żaneta|Żelisław
  `)
};
