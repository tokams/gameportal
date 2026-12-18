// A name can contain spaces. Separate entries with pipes or line breaks.
function names(text:string):string[] {
  return text.trim().split(/\||\n\s*/u);
}

// Lead with familiar examples for the timeout reveal, followed by other names and common aliases.
export const country={
  en:names(`
    Australia|Brazil|Canada|Denmark|Egypt|France|Germany|Hungary|Italy|Japan|Kenya|Latvia|Mexico|Norway
    Poland|Romania|Spain|Turkey|Ukraine|Vietnam
    Afghanistan|Albania|Algeria|Andorra|Angola|Antigua and Barbuda|Argentina|Armenia|Austria|Azerbaijan
    Bahamas|Bahrain|Bangladesh|Barbados|Belarus|Belgium|Belize|Benin|Bhutan|Bolivia|Bosnia
    Bosnia and Herzegovina|Botswana|Britain|Brunei|Brunei Darussalam|Bulgaria|Burkina Faso|Burma|Burundi
    Cabo Verde|Cambodia|Cameroon|Cape Verde|Central African Republic|Chad|Chile|China|Colombia|Comoros|Congo
    Costa Rica|Côte d'Ivoire|Croatia|Cuba|Cyprus|Czech Republic|Czechia|Democratic Republic of Congo
    Democratic Republic of the Congo|Djibouti|Dominica|Dominican Republic|DR Congo|DRC|East Timor|Ecuador
    El Salvador|Equatorial Guinea|Eritrea|Estonia|Eswatini|Ethiopia|Federated States of Micronesia|Fiji
    Finland|Gabon|Gambia|Georgia|Ghana|Great Britain|Greece|Grenada|Guatemala|Guinea|Guinea Bissau
    Guinea-Bissau|Guyana|Haiti|Holland|Honduras|Iceland|India|Indonesia|Iran|Iraq|Ireland|Israel|Ivory Coast
    Jamaica|Jordan|Kazakhstan|Kiribati|Kosovo|Kuwait|Kyrgyzstan|Laos|Lebanon|Lesotho|Liberia|Libya
    Liechtenstein|Lithuania|Luxembourg|Macedonia|Madagascar|Malawi|Malaysia|Maldives|Mali|Malta
    Marshall Islands|Mauritania|Mauritius|Micronesia|Moldova|Monaco|Mongolia|Montenegro|Morocco|Mozambique
    Myanmar|Namibia|Nauru|Nepal|Netherlands|New Zealand|Nicaragua|Niger|Nigeria|North Korea|North Macedonia
    Oman|Pakistan|Palau|Palestine|Panama|Papua New Guinea|Paraguay|People's Republic of China|Peru
    Philippines|Portugal|Qatar|Republic of Congo|Republic of Ireland|Republic of Korea|Republic of Moldova
    Republic of South Africa|Republic of the Congo|Russia|Russian Federation|Rwanda|Saint Kitts and Nevis
    Saint Lucia|Saint Vincent and Grenadines|Saint Vincent and the Grenadines|Samoa|San Marino
    São Tomé and Príncipe|Saudi Arabia|Senegal|Serbia|Seychelles|Sierra Leone|Singapore|Slovakia|Slovenia
    Solomon Islands|Somalia|South Africa|South Korea|South Sudan|Sri Lanka|State of Palestine|Sudan|Suriname
    Swaziland|Sweden|Switzerland|Syria|Taiwan|Tajikistan|Tanzania|Thailand|The Bahamas|The Gambia
    The Netherlands|The Philippines|Timor-Leste|Togo|Tonga|Trinidad and Tobago|Tunisia|Türkiye|Turkmenistan
    Tuvalu|UAE|Uganda|UK|United Arab Emirates|United Kingdom|United States|United States of America|Uruguay
    US|USA|Uzbekistan|Vanuatu|Vatican|Vatican City|Venezuela|Viet Nam|Yemen|Zambia|Zimbabwe
  `),
  pl:names(`
    Australia|Brazylia|Czechy|Dania|Egipt|Francja|Grecja|Hiszpania|Indie|Japonia|Kanada|Litwa|Meksyk|Niemcy
    Polska|Rumunia|Szwecja|Turcja|Ukraina|Włochy|Zambia
    Afganistan|Albania|Algieria|Andora|Angola|Antigua i Barbuda|Arabia Saudyjska|Argentyna|Armenia|Austria
    Azerbejdżan|Bahamy|Bahrajn|Bangladesz|Barbados|Belgia|Belize|Benin|Bhutan|Białoruś|Birma|Boliwia|Bośnia
    Bośnia i Hercegowina|Botswana|Brunei|Bułgaria|Burkina Faso|Burundi|Cabo Verde|Chile|Chiny
    Chińska Republika Ludowa|Chorwacja|Cypr|Czad|Czarnogóra|Demokratyczna Republika Konga|Dominika
    Dominikana|DRK|Dżibuti|Ekwador|Erytrea|Estonia|Eswatini|Etiopia|Federacja Rosyjska|Fidżi|Filipiny
    Finlandia|Gabon|Gambia|Ghana|Grenada|Gruzja|Gujana|Gwatemala|Gwinea|Gwinea Bissau|Gwinea Równikowa
    Gwinea-Bissau|Haiti|Holandia|Honduras|Indonezja|Irak|Iran|Irlandia|Islandia|Izrael|Jamajka|Jemen
    Jordania|Kambodża|Kamerun|Katar|Kazachstan|Kenia|Kirgistan|Kiribati|Kolumbia|Komory|Kongo
    Korea Południowa|Korea Północna|Koreańska Republika Ludowo-Demokratyczna|Kosowo|Kostaryka|Kuba|Kuwejt
    Laos|Lesotho|Liban|Liberia|Libia|Liechtenstein|Luksemburg|Łotwa|Macedonia|Macedonia Północna|Madagaskar
    Malawi|Malediwy|Malezja|Mali|Malta|Maroko|Mauretania|Mauritius|Mikronezja|Mjanma|Mołdawia|Monako
    Mongolia|Mozambik|Myanmar|Namibia|Nauru|Nepal|Niderlandy|Niger|Nigeria|Nikaragua|Norwegia|Nowa Zelandia
    Oman|Pakistan|Palau|Palestyna|Panama|Państwo Palestyna|Papua Nowa Gwinea|Papua-Nowa Gwinea|Paragwaj|Peru
    Portugalia|Republika Czeska|Republika Federalna Niemiec|Republika Francuska|Republika Konga
    Republika Kongo|Republika Korei|Republika Południowej Afryki|Republika Słowacka
    Republika Środkowoafrykańska|Republika Zielonego Przylądka|Rosja|RPA|Rwanda|Rzeczpospolita Polska
    Saint Kitts i Nevis|Saint Lucia|Saint Vincent i Grenadyny|Salwador|Samoa|San Marino|Senegal|Serbia
    Seszele|Sierra Leone|Singapur|Słowacja|Słowenia|Somalia|Sri Lanka|Stany Zjednoczone
    Stany Zjednoczone Ameryki|Suazi|Sudan|Sudan Południowy|Surinam|Syria|Szwajcaria|Tadżykistan|Tajlandia
    Tajwan|Tanzania|Timor Wschodni|Timor-Leste|Togo|Tonga|Trynidad i Tobago|Tunezja|Turkmenistan|Tuvalu
    Uganda|Urugwaj|USA|Uzbekistan|Vanuatu|Watykan|Wenezuela|Węgry|Wielka Brytania|Wietnam
    Wybrzeże Kości Słoniowej|Wyspy Marshalla|Wyspy Salomona|Wyspy Świętego Tomasza i Książęca
    Wyspy Zielonego Przylądka|ZEA|Zimbabwe|Zjednoczone Emiraty Arabskie|Zjednoczone Królestwo
  `)
};

// City names from Natural Earth 1:10m Populated Places (public domain), with corrections,
// common alternatives and additional towns. Polish municipalities from MSWiA, 16 April 2026.
// https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/
// https://www.gov.pl/web/mswia/baza-jst
const common=names(`
  A Coruña|Aalborg|Aarhus|Aba|Abadan|Abakan|Abbottabad|Abéché|Abeokuta|Aberdeen|Abilene|Acapulco|Adama
  Adana|Adapazarı|Adelaide|Aden|Adıyaman|Ado Ekiti|Agadez|Agadir|Agra|Ahmednagar|Ahwaz|Aix-en-Provence
  Ajaccio|Ajman|Akita|Akola|Akron|Aksu|Aktobe|Akure|Alajuela|Alamogordo|Alanya|Albacete|Albany|Albuquerque
  Aleksandrów Kujawski|Aleksandrów Łódzki|Aleppo|Ålesund|Algeciras|Alicante|Alice Springs|Aligarh
  Allentown|Almere|Almería|Alor Setar|Alta|Alta Floresta|Alton|Altoona|Alwernia|Amaravati|Amarillo|Ambon
  Americana|Ames|Amiens|Amman|Amravati|Amritsar|Anadyr|Anaheim|Anápolis|Anchorage|Anderson|Andrychów
  Angarsk|Angeles|Angers|Ankang|Ankara|Ann Arbor|Annaba|Annapolis|Annecy|Annopol|Anqing|Ansan|Anshan
  Anshun|Antalya|Antofagasta|Antsirabe|Antsiranana|Anyang|Apia|Appleton|Aracaju|Arad|Arak|Ardabil|Arendal
  Arequipa|Arica|Arlington|Armagh|Armenia|Arnhem|Asahikawa|Asansol|Asheville|Asmara|Aspen|Assisi|Astana
  Asunción|Atakpamé|Atar|Athens|Atlanta|Atlantic City|Atyrau|Auburn|Auckland|Augsburg|Augusta|Augustów
  Aurangabad|Aurora|Austin|Avignon|Awka|Aydın|Ayr|Babimost|Bacău|Bacolod|Badajoz|Baguio|Bahawalpur
  Bahía Blanca|Baia Mare|Baicheng|Baishan|Bakersfield|Baku|Balatonfüred|Balikpapan|Balıkesir|Baltimore
  Bamako|Bambari|Bamberg|Bamenda|Banda Aceh|Bandar Lampung|Bandar Seri Begawan|Bandundu|Bandung|Banff
  Bangkok|Bangor|Banja Luka|Banjarmasin|Bannu|Banská Bystrica|Baoding|Baoji|Baoshan|Baotou
  Baranów Sandomierski|Barcelona|Barcin|Barczewo|Bardhaman|Bardo|Bari|Bariloche|Barletta|Barlinek
  Barquisimeto|Barranquilla|Barreiras|Bartlett|Bartoszyce|Barwice|Basra|Basseterre|Bastia|Bath|Batman
  Baton Rouge|Battambang|Battle Creek|Bauru|Bay City|Baytown|Beaumont|Beaver Falls|Będzin|Bei'an|Beihai
  Beira|Bekasi|Bełchatów|Belém|Belfast|Belgaum|Belleville|Bellevue|Bellingham|Bello|Belmopan
  Belo Horizonte|Bełżyce|Bend|Bendigo|Bengaluru|Bengbu|Bengkulu|Benguela|Beni|Benoni|Benton Harbor|Benxi
  Berbera|Bergamo|Bergen|Berhampur|Berkeley|Besançon|Beverly Hills|Bhagalpur|Bhatpara|Bhavnagar|Bhilwara
  Bhiwandi|Bhopal|Bhubaneswar|Biała|Biała Piska|Biała Podlaska|Biała Rawska|Białaczów|Białobrzegi
  Białogard|Biały Bór|Białystok|Biarritz|Bidar|Biecz|Bielawa|Bielefeld|Bielsk Podlaski|Bielsko Biała
  Bielsko-Biała|Bieruń|Bierutów|Bieżuń|Bikaner|Bilaspur|Bilbao|Biłgoraj|Billings|Biloxi|Binghamton|Binjai
  Bircza|Birmingham|Biskupiec|Bismarck|Bissau|Bisztynek|Blachownia|Blackburn|Blackpool|Blacksburg|Blantyre
  Błaszki|Błażowa|Blenheim|Bloemfontein|Błonie|Bloomington|Boa Vista|Bobolice|Bobowa|Bobrowniki|Boca Raton
  Bochnia|Bochum|Bodø|Bodrum|Bodzanów|Bodzentyn|Bogatynia|Bogor|Bogoria|Boguchwała|Boguszów-Gorce|Boise
  Bojanowo|Bolesławiec|Bolimów|Bolków|Bolton|Bonn|Bordeaux|Borek Wielkopolski|Borne Sulinowo|Boston|Bouaké
  Boulder|Bournemouth|Bowling Green|Bradford|Braga|Brampton|Branice|Braniewo|Brańsk|Branson|Brasília
  Braunschweig|Brazzaville|Breda|Bregenz|Bremerhaven|Bremerton|Brest|Bridgeport|Bridgetown|Brighton
  Brighton and Hove|Brindisi|Brisbane|Bristol|Brno|Brodnica|Brody|Brok|Brownsville|Brunswick|Brusy|Brwinów
  Bryan|Bryne|Brzeg|Brzeg Dolny|Brześć Kujawski|Brzesko|Brzeszcze|Brzeziny|Brzostek|Brzozów|Bucaramanga
  Bucheon|Budva|Budzyń|Buenos Aires|Buffalo|Buk|Bukavu|Bukittinggi|Bukowno|Bulawayo|Bumba|Buôn Ma Thuột
  Burbank|Burgas|Burgos|Burlington|Burnley|Bursa|Busko Zdrój|Busko-Zdrój|Butembo|Butte|Butterworth|Buzău
  Bychawa|Byczyna|Bydgoszcz|Bystrzyca Kłodzka|Bytom|Bytom Odrzański|Bytów|Cà Mau|Cabimas|Caen
  Cagayan de Oro|Cagliari|Cairns|Calabar|Caldwell|Calgary|Cali|Callao|Camagüey|Cambridge|Camden|Campeche
  Campina Grande|Campinas|Campo Grande|Cần Thơ|Canberra|Cancún|Cangzhou|Cannes|Cannock|Canoas|Canterbury
  Canton|Cape Canaveral|Cape Coral|Capri|Caracas|Cardiff|Carlisle|Carson City|Cary|Casablanca|Caserta
  Casper|Castries|Caxias|Caxias do Sul|Cebu|Cedar Rapids|Cedynia|Cegłów|České Budějovice|Český Krumlov
  Ceuta|Chandler|Changchun|Changde|Changping|Changsha|Changwon|Changzhi|Changzhou|Chania|Chaoyang|Chaozhou
  Chapel Hill|Charleroi|Charleston|Charlotte|Charlottesville|Charlottetown|Chattanooga|Chęciny|Chełm
  Chełmek|Chełmno|Chelmsford|Chełmża|Chemnitz|Chengde|Chengdu|Chenzhou|Cheongju|Chester|Cheyenne
  Chiang Mai|Chichester|Chiclayo|Chico|Chifeng|Chimbote|Chitungwiza|Chmielnik|Chocianów|Chociwel|Chocz
  Chodecz|Chodzież|Chojna|Chojnice|Chojnów|Chongqing|Choroszcz|Chorzele|Chorzów|Choszczno|Christchurch
  Chrzanów|Ciechanów|Ciechanowiec|Ciechocinek|Ciepielów|Cieszanów|Cieszyn|Ciężkowice|Cilacap|Cincinnati
  Ciudad Bolívar|Ciudad de la Paz|Ciudad del Este|Ciudad Guayana|Ciudad Juárez|Clarksville|Clearwater
  Clermont-Ferrand|Cleveland|Ćmielów|Cochabamba|Cocoa Beach|Coimbatore|Coimbra|Colchester|Colima
  Colorado Springs|Columbia|Columbus|Como|Comodoro Rivadavia|Compton|Concepción|Concord|Conway|Coos Bay
  Copiapó|Coral Gables|Coral Springs|Córdoba|Cork|Corpus Christi|Corrientes|Çorum|Corumbá|Corvallis
  Council Bluffs|Coventry|Covington|Coyhaique|Cranbourne|Cruzeiro do Sul|Cúcuta|Cuenca|Cuernavaca|Cuiabá
  Culiacán|Culver City|Cumaná|Cusco|Cuttack|Cuzco|Cybinka|Czaplinek|Czarna Białostocka|Czarna Woda|Czarne
  Czarnków|Czarny Dunajec|Czchów|Czechowice-Dziedzice|Czeladź|Czemierniki|Czempiń|Czerniejewo|Czersk
  Czerwieńsk|Czerwińsk nad Wisłą|Czerwionka-Leszczyny|Człopa|Człuchów|Czyżew|Da Nang|Dąbie
  Dąbrowa Białostocka|Dąbrowa Górnicza|Dąbrowa Tarnowska|Dąbrowice|Daegu|Daejeon|Dakar|Daleszyce|Dalian
  Dallas|Dalton|Damanhur|Dammam|Dandong|Daqing|Dar es Salaam|Darłowo|Darmstadt|Darwin|Datong|Davao
  Davenport|David|Davos|Dayton|Daytona Beach|Dębica|Dęblin|Dębno|Debrzno|Decatur|Dehradun|Delft|Delhi
  Denizli|Denpasar|Denton|Denver|Derby|Derry|Des Moines|Detroit|Dezful|Dezhou|Dhaka|Dhanbad|Dhule|Dijon
  Dili|Diyarbakır|Dobczyce|Dobiegniew|Dobra|Dobre|Dobre Miasto|Dobrodzień|Dobrzany|Dobrzyca
  Dobrzyń nad Wisłą|Dodoma|Doha|Dolsk|Doncaster|Dongguan|Dortmund|Dothan|Douglas|Dover|Drammen|Drawno
  Drawsko Pomorskie|Drezdenko|Drobeta-Turnu Severin|Drobin|Drogheda|Drohiczyn|Drzewica|Dubbo|Dubiecko
  Dubuque|Duisburg|Dukla|Duluth|Dumfries|Dundalk|Dundee|Dunedin|Dunfermline|Dunhuang|Duque de Caxias
  Durango|Durazno|Durban|Durham|Durrës|Düsseldorf|Duszniki-Zdrój|Dynów|Działdowo|Działoszyce|Działoszyn
  Dzierzgoń|Dzierżoniów|Dziwnów|Eagle Pass|East London|Eau Claire|Ebolowa|Edinburg|Edirne|Edmonton
  Egersund|Eindhoven|El Paso|Elazığ|Eldoret|Elgin|Elizabeth|Ełk|Elkhart|Elmira|Ely|Encarnación|Enschede
  Enugu|Erdenet|Erfurt|Erie|Erzincan|Erzurum|Esbjerg|Eskişehir|Espoo|Essen|Eugene|Eureka|Evanston
  Evansville|Everett|Exeter|Fairbanks|Fargo|Faridabad|Faro|Fayetteville|Feira de Santana|Fergana|Ferrara
  Fez|Fianarantsoa|Finnsnes|Firozabad|Flagstaff|Flint|Florianópolis|Foggia|Fond du Lac|Formosa
  Fort Collins|Fort Lauderdale|Fort Myers|Fort Pierce|Fort Smith|Fort Wayne|Fort William|Fort Worth
  Fortaleza|Foshan|Foz do Iguaçu|Frampol|Franca|Franceville|Francistown|Frankfort|Frankfurt
  Frankfurt am Main|Fredericksburg|Fredrikstad|Freeport|Freetown|Freiburg|Fremantle|Fremont|Fresno|Frisco
  Frombork|Fukuoka|Fullerton|Funafuti|Funchal|Fürth|Fushun|Fuxin|Fuzhou|Gąbin|Gaborone|Gainesville
  Galveston|Galway|Ganzhou|Gao|Garland|Garoua|Garwolin|Gary|Gąsawa|Gaza|Gaziantep|Gdynia|Geelong|Gejiu
  General Santos|George|George Town|Georgetown|Gera|Ghaziabad|Gielniów|Gifu|Gijón|Gilbert|Girona|Gitega
  Giza|Giżycko|Gjøvik|Glasgow|Glendale|Glinojeck|Gliwice|Głogów|Głogów Małopolski|Głogówek|Gloucester
  Głowaczów|Głowno|Głubczyce|Głuchołazy|Głuszyca|Gniew|Gniewkowo|Gniezno|Gogolin|Goiânia|Gołańcz|Golczewo
  Gold Coast|Gołdap|Goleniów|Golina|Golmud|Golub-Dobrzyń|Goma|Gómez Palacio|Goniądz|Góra|Góra Kalwaria
  Goraj|Gorakhpur|Gorlice|Goroka|Gorontalo|Górowo Iławeckie|Górzno|Gorzów|Gorzów Śląski
  Gorzów Wielkopolski|Gościno|Gostyń|Gostynin|Gouda|Gowarczów|Goyang|Gozdnica|Gqeberha|Grabów
  Grabów nad Prosną|Grajewo|Grand Forks|Grand Junction|Grand Prairie|Grand Rapids|Graz|Great Falls|Greeley
  Green Bay|Greenock|Greensboro|Greenville|Grenoble|Grimstad|Grodków|Grodno|Grodzisk Mazowiecki
  Grodzisk Wielkopolski|Grójec|Groningen|Grozny|Grudziądz|Grybów|Gryfice|Gryfino|Gryfów Śląski|Guadalajara
  Guangyuan|Guayaquil|Guaymas|Gubin|Guilin|Guiyang|Gujrat|Gulbarga|Gulfport|Gulu|Guntur|Guwahati|Gwangju
  Győr|Haarlem|Hachiōji|Hagerstown|Haikou|Hail|Hailar|Hajnówka|Hakodate|Halden|Halifax|Halinów|Halle|Hama
  Hamadan|Hamamatsu|Hamar|Hamburg|Hamilton|Hammerfest|Hampton|Handan|Hangzhou|Hanoi|Harare|Harbin
  Harlingen|Harrisburg|Harstad|Hartford|Hasselt|Hat Yai|Hattiesburg|Haugesund|Hechi|Hefei|Hegang
  Heidelberg|Hel|Helena|Helsingborg|Henderson|Hengshui|Hengyang|Heraklion|Herat|Hereford|Hermosillo|Heyuan
  Heze|Hickory|Hilo|Hisar|Ho Chi Minh|Hobart|Hoboken|Hohhot|Holguín|Hollywood|Homestead|Hønefoss|Honiara
  Honolulu|Hotan|Houma|Houston|Howrah|Hrubieszów|Huai'an|Huaibei|Huainan|Huambo|Huancayo|Huangshi|Huế
  Huelva|Hull|Huntington|Huntsville|Hurghada|Huzhou|Ibadan|Ibagué|Ibiza|Ica|Idaho Falls|Ife|Ikare|Iława
  Iligan|Ilorin|Iłowa|Iłża|Imielin|Independence|Indianapolis|Indore|Ingolstadt|Innsbruck|Inowłódz|Ińsko
  Interlaken|Inverness|Iowa City|Ipatinga|Ipoh|Ipswich|Iqaluit|Iquique|Iquitos|Irapuato|Irbid|Irvine
  Irving|Isfahan|İskenderun|Islamabad|Ismailia|Isparta|Itajaí|Ithaca|Itu|Iwaki|Iwaniska|Iwonicz-Zdrój
  Izbica|Izbica Kujawska|Izmir|Jabłonowo Pomorskie|Jaboatão dos Guararapes|Jackson|Jacksonville|Jadów|Jaén
  Jaipur|Jambi|Jamshedpur|Janesville|Janikowo|Janów|Janów Lubelski|Janów Podlaski|Janowiec Wielkopolski
  Jaraczewo|Jarocin|Jarosław|Jasień|Jasło|Jastarnia|Jastrowie|Jastrząb|Jastrzębie Zdrój|Jastrzębie-Zdrój
  Jawor|Jawornik Polski|Jaworzno|Jaworzyna Śląska|Jayapura|Jedlicze|Jedlina-Zdrój|Jedlnia-Letnisko
  Jędrzejów|Jedwabne|Jefferson City|Jelcz-Laskowice|Jena|Jeonju|Jersey City|Jeziorany|Jeżów|Jhang|Jhansi
  Ji-Paraná|Ji'an|Jiamusi|Jiangmen|Jiaozuo|Jiaxing|Jinan|Jincheng|Jingdezhen|Jingzhou|Jinhua|Jining|Jinja
  Jinzhou|Jiujiang|Jixi|João Pessoa|Joensuu|Johannesburg|Johnson City|Johnstown|Johor Bahru|Joinville
  Joliet|Jonesboro|Jönköping|Joplin|Jordanów|Józefów|Józefów nad Wisłą|Juiz de Fora|Jundiaí|Juneau
  Jutrosin|Jyväskylä|Kabul|Kabwe|Kaczory|Kaduna|Kagoshima|Kahramanmaraş|Kaifeng|Kaiserslautern|Kalamata
  Kalamazoo|Kalemie|Kalety|Kalgoorlie|Kalispell|Kalisz|Kalisz Pomorski|Kałuszyn|Kalwaria Zebrzydowska
  Kalyan|Kamień Krajeński|Kamień Pomorski|Kamieniec Ząbkowicki|Kamienna Góra|Kamieńsk|Kamionka|Kampala
  Kananga|Kanazawa|Kańczuga|Kandahar|Kandy|Kankakee|Kankan|Kano|Kanpur|Kansas City|Kaohsiung|Kaolack
  Kaposvár|Karabük|Karaganda|Karaman|Karbala|Karczew|Kargowa|Karlino|Karlovy Vary|Karlsruhe|Karpacz
  Kartuzy|Karviná|Kasongo|Kassala|Kassel|Katowice|Katsina|Katy|Kąty Wrocławskie|Kawagoe|Kawasaki|Kayes
  Kayseri|Kazanów|Kazimierz Dolny|Kazimierza Wielka|Kcynia|Kecskemét|Kędzierzyn-Koźle|Keelung|Kelowna|Kemi
  Kenitra|Kennewick|Kępice|Kępno|Kerman|Kętrzyn|Kęty|Key West|Khulna|Kiel|Kielce|Kiernozia|Kietrz|Kigali
  Kikół|Kikwit|Kilkenny|Killarney|Killeen|Kingsport|Kingston|Kingston upon Hull|Kingstown|Kirkenes|Kirkuk
  Kirkwall|Kiruna|Kisangani|Kisielice|Kissimmee|Kisumu|Kitchener|Kitwe|Kitzbühel|Kırıkkale|Klagenfurt
  Klamath Falls|Kłecko|Kleczew|Kleszczele|Klimontów|Kłobuck|Kłodawa|Kłodzko|Kluczbork|Knoxville|Knurów
  Knyszyn|Kobe|Kobylin|Kobyłka|Kobylnica|Kōchi|Kock|Kohat|Kokand|Kokkola|Kokomo|Kołaczyce|Kolbuszowa
  Kolhapur|Kolkata|Kollam|Kolno|Koło|Kołobrzeg|Kolonowskie|Koluszki|Kolwezi|Kom Ombo|Kongsberg|Kongsvinger
  Koniecpol|Konin|Konotop|Końskie|Końskowola|Konstancin-Jeziorna|Konstantynów Łódzki|Konstanz|Konya
  Koprzywnica|Korfantów|Kōriyama|Korla|Kórnik|Koronowo|Korsze|Kościan|Kościerzyna|Kosów Lacki|Kostrzyn
  Kostrzyn nad Odrą|Koszalin|Koszyce|Kota|Kota Bharu|Kota Kinabalu|Kotor|Kotte|Kowal|Kowalewo Pomorskie
  Kowary|Kozhikode|Koziegłowy|Kozienice|Koźmin Wielkopolski|Koźminek|Kożuchów|Krabi|Krajenka|Kramatorsk
  Krapkowice|Kraśnik|Krasnobród|Krasnodar|Krasnystaw|Kristiansand|Kristiansund|Krobia|Krośniewice|Krosno
  Krosno Odrzańskie|Krotoszyn|Kruszwica|Krynica Morska|Krynica-Zdrój|Krynki|Krzanowice|Krzepice
  Krzeszowice|Krzywiń|Krzyż Wielkopolski|Książ Wielki|Książ Wielkopolski|Kuala Lumpur|Kuala Terengganu
  Kuantan|Kuching|Kudowa-Zdrój|Kumamoto|Kumasi|Kunming|Kunów|Kuopio|Kupang|Kuqa|Kurgan|Kurów|Kursk|Kushiro
  Kütahya|Kutno|Kuźnia Raciborska|Kwidzyn|La Crosse|La Paz|La Plata|La Rochelle|La Serena|Łabiszyn
  Lądek-Zdrój|Lae|Lafayette|Lagos|Łagów|Lahti|Lake Charles|Lake Havasu City|Lakeville|Lancaster|Łańcut
  Langfang|Lansing|Lanzhou|Laoag|Łapy|Laredo|Larkana|Larnaca|Larnaka|Las Cruces|Las Palmas
  Las Palmas de Gran Canaria|Las Vegas|Łasin|Łask|Łaskarzew|Łaszczów|Latakia|Latowicz|Latur|Launceston
  Lawrence|Lawton|Łaziska Górne|Łazy|Le Mans|Łeba|Lębork|Lecce|Łęczna|Łęczyca|Lędziny|Leeds|Leeuwarden
  Legazpi|Legionowo|Legnica|Leh|Leicester|Leiden|Łęknica|León|Lerwick|Leshan|Lesko|Leśna|Leśnica|Leszno
  Leticia|Leuven|Leverkusen|Lewin Brzeski|Lewiston|Lexington|Leżajsk|Lhasa|Lianyungang|Liaoyang|Liaoyuan
  Liberec|Libiąż|Libreville|Lichfield|Lida|Lidzbark|Lidzbark Warmiński|Liège|Likasi|Lille|Lillehammer
  Lilongwe|Lima|Limanowa|Limassol|Limerick|Limoges|Limón|Lincoln|Linfen|Lingyuan|Linköping|Linyi|Linz
  Lipiany|Lipno|Lipsk|Lipsko|Lisburn|Little Rock|Liupanshui|Liuzhou|Liverpool|Livingstone|Livorno|Lobamba
  Łobez|Łobżenica|Locarno|Łochów|Logan|Logroño|Lomé|Łomianki|Łomża|Londonderry|Londrina|Long Beach
  Long Xuyên|Longview|Longyan|Łopuszno|Los Angeles|Los Teques|Łosice|Louisville|Lourdes|Lowell|Łowicz
  Lu'an|Luanda|Lubaczów|Lubań|Lubango|Lubartów|Lubawa|Lubawka|Lubbock|Lubień Kujawski|Lubin|Lubliniec
  Lubniewice|Lubomierz|Luboń|Lubowidz|Lubraniec|Lubsko|Lubumbashi|Lubycza Królewska|Lucca|Lucknow|Lugano
  Łuków|Łukowica|Luleå|Lund|Luohe|Luoyang|Lusaka|Lutomiersk|Luton|Lututów|Luzhou|Lwówek|Lwówek Śląski
  Lynchburg|Lyon|Ma'anshan|Maastricht|Macapá|Maceió|Maciejowice|Macon|Madison|Madras|Maebashi|Magadan
  Magdeburg|Magnitogorsk|Magnuszew|Mahajanga|Mahalapye|Maiduguri|Maiquetía|Majuro|Makarska
  Maków Mazowiecki|Maków Podhalański|Makurdi|Malabo|Malakal|Malang|Malanje|Malatya|Malbork|Malegaon|Malibu
  Małkinia Górna|Malmö|Małogoszcz|Małomice|Manado|Managua|Manama|Manaus|Manchester|Mandal|Mandurah
  Mangalore|Manhattan|Manila|Manisa|Manizales|Mankato|Mannheim|Mansfield|Maoming|Maputo|Mar del Plata
  Marabá|Maracaibo|Maracay|Marbella|Mardan|Margonin|Maribor|Marietta|Maringá|Mariupol|Markham|Marki|Maroua
  Marrakech|Mary|Maseru|Maszewo|Matadi|Matamoros|Mataram|Mataró|Mathura|Matola|Matsuyama|Maturín|Mazatlán
  Mbabane|Mbale|Mbandaka|Mbeya|Mbuji-Mayi|McAllen|Medan|Medellín|Medford|Meerut|Meizhou|Meknes|Melbourne
  Melekeok|Melilla|Melitopol|Melun|Memphis|Mendoza|Merced|Mérida|Mersin|Meru|Mesa|Metairie|Metz|Mexicali
  Miami|Miami Beach|Mianyang|Miasteczko Krajeńskie|Miasteczko Śląskie|Miastko|Michałowo|Middlesbrough
  Midland|Miechów|Międzybórz|Międzychód|Międzylesie|Międzyrzec Podlaski|Międzyrzecz|Międzyzdroje
  Miejska Górka|Miękinia|Mielec|Mielno|Mieroszów|Mieścisko|Mieszkowice|Mikołajki|Mikołów|Mikstat|Miłakowo
  Milanówek|Milicz|Miłomłyn|Miłosław|Milton Keynes|Milwaukee|Minneapolis|Minot|Mińsk Mazowiecki|Mirny
  Mirosławiec|Mirpur Khas|Mirsk|Misrata|Mississauga|Missoula|Mito|Miyazaki|Mława|Młynary|Mo i Rana|Mobile
  Modena|Modesto|Modliborzyce|Mogielnica|Mogilno|Molde|Mombasa|Mońki|Monroe|Monrovia|Monterey|Monterrey
  Montes Claros|Montevideo|Montgomery|Montpelier|Montpellier|Montréal|Monza|Morąg|Morawica|Mordy|Morelia
  Morgantown|Morogoro|Moroni|Moryń|Moshi|Mosina|Moss|Mostar|Mosul|Moundou|Mount Hagen|Mount Isa
  Mountain View|Mrągowo|Mrocza|Mrozy|Mszana Dolna|Mszczonów|Mudanjiang|Mufulira|Multan|Muncie|Münster
  Murfreesboro|Murowana Goślina|Muskegon|Muszyna|Muzaffarnagar|Muzaffarpur|Mwanza|Myrtle Beach|Myślenice
  Myślibórz|Mysłowice|Mysore|Myszków|Myszyniec|Mzuzu|Nacala|Naga|Nagano|Nagasaki|Nagpur|Naha|Nairobi
  Nakhon Ratchasima|Nakło nad Notecią|Nakuru|Nałęczów|Namangan|Nampula|Namsos|Namur|Namysłów|Nanchang
  Nanchong|Nancy|Nanning|Nantes|Nantong|Nanyang|Napa|Napier|Naples|Nara|Narol|Nashik|Nashua|Nashville
  Nasielsk|Nassau|Natal|National City|Naypyidaw|Ndola|Neijiang|Neiva|Nekla|Neuquén|New Albany|New Bedford
  New Brunswick|New Haven|New London|Newark|Newcastle|Newcastle upon Tyne|Newport|Newport Beach|Newry
  Ngerulmud|Nha Trang|Niagara Falls|Niamey|Nidzica|Niemcza|Niemodlin|Niepołomice|Nieszawa|Niigata|Nijmegen
  Nikko|Nikopol|Nîmes|Ningbo|Niš|Nisko|Niterói|Nizamabad|Nogales|Nome|Norfolk|Norman|North Bay|Norwich
  Nottingham|Nouméa|Nova Iguaçu|Novara|Novi Sad|Novo Hamburgo|Nowa Dęba|Nowa Ruda|Nowa Sarzyna|Nowa Słupia
  Nowa Sól|Nowe|Nowe Brzesko|Nowe Miasteczko|Nowe Miasto|Nowe Miasto Lubawskie|Nowe Miasto nad Pilicą
  Nowe Skalmierzyce|Nowe Warpno|Nowogard|Nowogród|Nowogród Bobrzański|Nowogrodziec|Nowy Dwór Gdański
  Nowy Dwór Mazowiecki|Nowy Korczyn|Nowy Sącz|Nowy Staw|Nowy Targ|Nowy Tomyśl|Nowy Wiśnicz|Nuevo Laredo
  Nuku'alofa|Nukus|Nusantara|Nuuk|Nyíregyháza|Nysa|Nzérékoré|Oakland|Oborniki|Oborniki Śląskie|Obrzycko
  Ocala|Oceanside|Odense|Odessa|Odolanów|Odrzywół|Ogbomosho|Ogden|Ogrodzieniec|Ohrid|Ōita|Okayama
  Oklahoma City|Okonek|Oława|Oldenburg|Oldham|Olecko|Oleśnica|Olesno|Oleszyce|Olinda|Olkusz|Olongapo
  Olsztynek|Olszyna|Olympia|Omagh|Omaha|Omdurman|Omsk|Opalenica|Opatija|Opatów|Opatówek|Opatowiec|Opoczno
  Opole|Opole Lubelskie|Oradea|Oran|Orange|Ordu|Orenburg|Orizaba|Orlando|Orneta|Orzesze|Orzysz|Osaka
  Oshawa|Oshkosh|Osieck|Osieczna|Osiek|Osjaków|Osnabrück|Ośno Lubuskie|Östersund|Ostróda|Ostrołęka
  Ostroróg|Ostrów Lubelski|Ostrów Mazowiecka|Ostrów Wielkopolski|Ostrowiec Świętokrzyski|Ostrzeszów
  Oświęcim|Otmuchów|Ōtsu|Ottawa|Otwock|Otyń|Oulu|Ourense|Oviedo|Owensboro|Oyo|Ożarów|Ożarów Mazowiecki
  Ozimek|Ozorków|Pabianice|Pacanów|Pachuca|Paczków|Padang|Paderborn|Padova|Pafos|Pajęczno|Pakość|Palembang
  Palermo|Palikir|Palm Bay|Palm Beach|Palm Springs|Palma|Palma de Mallorca|Palmerston North|Palo Alto|Palu
  Panama City|Panzhihua|Papeete|Paphos|Parakou|Paramaribo|Parbhani|Parczew|Pardubice|Parkersburg|Parma
  Pärnu|Parzęczew|Pasadena|Pasay|Pasłęk|Pasuruan|Pasym|Paterson|Patiala|Patna|Patras|Pattaya|Pécs
  Pekanbaru|Pełczyce|Pelotas|Pelplin|Pemba|Pensacola|Penza|Penzance|Peoria|Pereira|Perm|Perpignan|Perth
  Perugia|Pescara|Peterborough|Petersburg|Petrolina|Phan Thiết|Phnom Penh|Phoenix|Phuket|Piaseczno|Piaski
  Piastów|Piątek|Piatra Neamț|Piechowice|Piekary Śląskie|Piekoszów|Pieniężno|Pieńsk|Pierre|Pierzchnica
  Pieszyce|Pietermaritzburg|Piła|Pilawa|Piława Górna|Pilica|Pilzno|Pińczów|Pine Bluff|Pingdingshan
  Pingxiang|Pionki|Piotrków Kujawski|Piotrków Trybunalski|Piracicaba|Pisz|Piszczac|Pittsburgh|Piura
  Piwniczna Zdrój|Piwniczna-Zdrój|Plano|Pleszew|Płock|Płońsk|Płoty|Plymouth|Pniewy|Pobiedziska|Pocatello
  Poddębice|Podgorica|Podkowa Leśna|Podolsk|Pogorzela|Pohang|Pointe-Noire|Polanica-Zdrój|Połaniec|Polanów
  Połczyn Zdrój|Połczyn-Zdrój|Police|Polkowice|Pompano Beach|Poniatowa|Poniec|Ponta Delgada|Ponta Grossa
  Pontiac|Pontianak|Poprad|Poręba|Porsgrunn|Port Arthur|Port Charlotte|Port Elizabeth|Port Harcourt
  Port Louis|Port Moresby|Port of Spain|Port Said|Port Sudan|Port Vila|Port-au-Prince|Port-Gentil|Portland
  Porto|Porto Alegre|Porto Velho|Porto-Novo|Portsmouth|Posadas|Poughkeepsie|Poznań|Prabuty|Praia|Praszka
  Prescott|Preston|Pretoria|Prince Rupert|Princeton|Prochowice|Prószków|Proszowice|Providence|Provo
  Pruchnik|Prudnik|Prusice|Pruszcz|Pruszcz Gdański|Pruszków|Przasnysz|Przecław|Przedbórz|Przedecz|Przemków
  Przemyśl|Przeworsk|Przyrów|Przysucha|Przytyk|Pszczyna|Pszów|Pucallpa|Puck|Puebla|Pueblo|Puerto Ayacucho
  Puerto la Cruz|Puerto Montt|Pula|Puławy|Pułtusk|Pune|Punta Arenas|Puszczykowo|Putian|Putrajaya|Puyang
  Pyrzyce|Pyskowice|Pyzdry|Qingdao|Qingyuan|Qinhuangdao|Qiqihar|Qitaihe|Quanzhou|Québec|Queenstown
  Quelimane|Quetzaltenango|Quezon City|Quincy|Quzhou|Rabat|Rabaul|Rabka|Rabka-Zdrój|Rạch Giá|Raciąż
  Racibórz|Racine|Radków|Radlin|Radłów|Radom|Radomsko|Radomyśl Wielki|Radoszyce|Radymno|Radziejów
  Radzionków|Radzymin|Radzyń Chełmiński|Radzyń Podlaski|Raipur|Rajapalayam|Rajgród|Rakoniewice|Raleigh
  Ramallah|Râmnicu Vâlcea|Ranchi|Rapid City|Raszków|Ratlam|Rawa Mazowiecka|Rawalpindi|Rawicz|Reading
  Recife|Recz|Reda|Redding|Redmond|Redwood City|Regina|Reims|Rejowiec|Rejowiec Fabryczny|Rennes|Reno
  Resistencia|Resko|Reszel|Reykjavík|Reynosa|Ribeirão Preto|Riberalta|Richmond|Rijeka|Rimini|Rio
  Rio Branco|Rio de Janeiro|Río Gallegos|Ripon|Riverside|Rize|Rizhao|Roanoke|Rochester|Rock Hill
  Rock Island|Rockford|Rockhampton|Rocky Mount|Rogoźno|Rohtak|Ropczyce|Røros|Rørvik|Rosario|Roseau
  Roskilde|Rostock|Rotorua|Rotterdam|Rouen|Rovaniemi|Różan|Rozprza|Ruciane-Nida|Ruda Śląska
  Rudnik nad Sanem|Rumia|Ruse|Rybnik|Rychtal|Rychwał|Rydułtowy|Rydzyna|Ryglice|Ryki|Rymanów|Ryn|Rypin
  Rzepin|Rzeszów|Rzgów|Saarbrücken|Sabha|Sacramento|Safi|Saginaw|Saharanpur|Saint George's|Saint John
  Saint John's|Saint Louis|Saint Paul|Saint Tropez|Saint-Denis|Saint-Étienne|Saint-Tropez|Saipan|Sakata
  Salem|Salerno|Salford|Salinas|Salisbury|Salt Lake City|Salta|Saltillo|Salvador|Salzburg|Samara|Samarinda
  Sambalpur|Samsun|Samut Prakan|San Angelo|San Antonio|San Bernardino|San Cristóbal|San Diego
  San Francisco|San Gimignano|San José|San Juan|San Lorenzo|San Luis|San Luis Obispo|San Luis Potosí
  San Marcos|San Marino|San Mateo|San Miguel de Tucumán|San Pedro Sula|San Remo|San Salvador
  San Salvador de Jujuy|Sandakan|Sandefjord|Sandnes|Sandomierz|Sandvika|Sanford|Sangli|Şanlıurfa|Sanniki
  Sanok|Sanremo|Santa Ana|Santa Barbara|Santa Clara|Santa Clarita|Santa Cruz|Santa Cruz de Tenerife
  Santa Fe|Santa Maria|Santa Marta|Santa Monica|Santa Rosa|Santander|Santarém|Santiago
  Santiago de Compostela|Santiago de Cuba|Santiago de los Caballeros|Santiago del Estero|Santo André
  Santo Domingo|Santos|Sanya|São José do Rio Preto|São José dos Campos|São José dos Pinhais|São Luís
  São Paulo|São Tomé|Sapele|Sapporo|Sarasota|Saratoga Springs|Sargodha|Sarpsborg|Saskatoon|Sassari
  Satu Mare|Sault Ste. Marie|Savannah|Scarborough|Schenectady|Ścinawa|Scottsdale|Scranton|Seattle
  Sędziszów|Sędziszów Małopolski|Ségou|Sejny|Semarang|Sendai|Seongnam|Sępólno Krajeńskie|Sępopol|Seremban
  Serock|Serowe|Setúbal|Shah Alam|Shahjahanpur|Shahrisabz|Shangqiu|Shangrao|Shantou|Shaoguan|Shaoxing
  Sheboygan|Sheffield|Shenyang|Shenzhen|Shihezi|Shijiazhuang|Shillong|Shivamogga|Shiyan|Shizuishan
  Shizuoka|Shreveport|Shuangyashan|Shuozhou|Sianów|Šibenik|Siechnice|Siedlce|Siedliszcze|Siem Reap
  Siemianowice Śląskie|Siemiatycze|Siena|Sieniawa|Siennica|Sienno|Sieradz|Sieraków|Sierpc|Siewierz|Siirt
  Sikar|Siliguri|Sintra|Sioux City|Sioux Falls|Siping|Sitka|Sittwe|Sivas|Skała|Skalbmierz|Skarszewy
  Skaryszew|Skarżysko-Kamienna|Skawina|Skępe|Skien|Skierniewice|Skoczów|Skoki|Skopje|Skórcz|Skwierzyna
  Sława|Sławków|Sławno|Ślesin|Slidell|Sligo|Słomniki|Słubice|Słupca|Słupsk|Śmigiel|Sobków|Sobótka
  Sóc Trăng|Sochaczew|Sochocin|Sofia|Sokółka|Sokołów Małopolski|Sokołów Podlaski|Sokoto|Solapur
  Solec Kujawski|Solec nad Wisłą|Soledad|Sompolno|Songyuan|Sopot|Sorocaba|Sorrento|Sośnicowice|Sosnowiec
  South Bend|South Tarawa|Southampton|Southaven|Southend-on-Sea|Spanish Town|Spartanburg|Split|Spokane
  Spring Hill|Springfield|Śrem|Środa Śląska|Środa Wielkopolska|St Albans|St Asaph|St Davids|St Louis
  St Paul|St. Albans|St. Augustine|St. Charles|St. Cloud|St. George|St. George's|St. John's|St. Joseph
  St. Louis|St. Paul|St. Petersburg|Stalowa Wola|Stamford|Stanisławów|Stanley|Stąporków|Stara Zagora
  Starachowice|Stargard|Starogard Gdański|Staroźreby|Stary Sącz|Staszów|State College|Stavanger|Stawiski
  Stawiszyn|Steinkjer|Stepnica|Stęszew|Stirling|Stockton|Stoczek Łukowski|Stoke|Stoke-on-Trent|Stopnica
  Stord|Stronie Śląskie|Strumień|Stryków|Strzegom|Strzelce Krajeńskie|Strzelce Opolskie|Strzeleczki
  Strzelin|Strzelno|Strzyżów|Stuttgart|Sucha Beskidzka|Suchań|Suchedniów|Suchowola|Sucre|Suez|Suining
  Sukkur|Sulechów|Sulęcin|Sulejów|Sulejówek|Sułkowice|Sulmierzyce|Sumter|Sumy|Sunderland|Sundsvall
  Sungai Petani|Sunnyvale|Sunshine Coast|Supraśl|Surakarta|Surat|Surat Thani|Suraż|Surgut|Surrey|Susz|Suva
  Suwałki|Suwon|Suzhou|Svolvær|Swansea|Swarzędz|Świątniki Górne|Świdnica|Świdnik|Świdwin|Świebodzice
  Świebodzin|Świecie|Świeradów-Zdrój|Świerzawa|Świętochłowice|Syców|Szadek|Szamocin|Szamotuły|Szczawnica
  Szczawno-Zdrój|Szczebrzeszyn|Szczecinek|Szczekociny|Szczucin|Szczuczyn|Szczyrk|Szczytna|Szczytno
  Székesfehérvár|Szepietowo|Szklarska Poręba|Szlichtyngowa|Szolnok|Szombathely|Szprotawa|Sztum|Szubin
  Szydłów|Szydłowiec|Ta'izz|Tabuk|Tacna|Tacoma|Tahoua|Tai'an|Tainan|Taiyuan|Taizhou|Takamatsu|Tallahassee
  Tallinn|Tamale|Tamanrasset|Tampa|Tampere|Tampico|Tangshan|Tanjung Pandan|Tanta|Taoyuan|Tarakan|Tarawa
  Taraz|Tarczyn|Târgu Mureș|Tarija|Tarnobrzeg|Tarnogród|Tarnów|Tarnowskie Góry|Tarragona|Tartu|Taubaté
  Tauranga|Tawau|Tbilisi|Tczew|Tegucigalpa|Tekirdağ|Tempe|Temple|Tepic|Teplice|Teresina|Terespol|Ternate
  Terre Haute|Tete|Texarkana|Texas City|Thái Nguyên|Thimphu|Thiruvananthapuram|Thoothukudi|Thunder Bay
  Tianshui|Tieling|Tijuana|Tilburg|Timbuktu|Timișoara|Timmins|Tirana|Titusville|Tlaxcala|Tłuszcz|Tokaj
  Tokat|Tokushima|Toledo|Toliara|Tolkmicko|Toluca|Tomaszów Lubelski|Tomaszów Mazowiecki|Tomsk|Tongliao
  Tongling|Tønsberg|Topeka|Toronto|Torrance|Torreón|Torzym|Toszek|Toulon|Toulouse|Tours|Townsville|Toyama
  Trabzon|Trenton|Treviso|Trinidad|Trnava|Trogir|Tromsø|Trondheim|Trujillo|Truro|Trzcianka|Trzciel
  Trzcińsko-Zdrój|Trzebiatów|Trzebinia|Trzebnica|Trzemeszno|Tsu|Tuchola|Tuchów|Tucson|Tuczno|Tulare
  Tuliszków|Tułowice|Tulsa|Tumkur|Tunis|Turek|Türkmenabat|Turku|Turobin|Tuscaloosa|Tuszyn|Tuxtla Gutiérrez
  Twardogóra|Tychowo|Tychy|Tyczyn|Tykocin|Tyler|Tyszowce|Uberlândia|Ubud|Udine|Ufa|Ujazd|Ujjain|Ujście
  Ulanów|Ulm|Ulsan|Umeå|Uniejów|Upington|Uppsala|Urbana|Urmia|Urzędów|Uşak|Ust-Ilimsk|Ustroń
  Ustrzyki Dolne|Utica|Utsunomiya|Uyo|Vaasa|Vadodara|Vadsø|Vaduz|Vail|Valdivia|Valdosta|Valencia
  Valladolid|Valledupar|Vallejo|Valletta|Valparaíso|Vantaa|Varna|Västerås|Vaughan|Veracruz|Vereeniging
  Vero Beach|Versailles|Victoria|Victorville|Việt Trì|Vigo|Vila Velha|Vilhena|Villach|Villahermosa
  Villavicencio|Viña del Mar|Vinh|Virginia Beach|Visakhapatnam|Visalia|Vitoria|Vitória da Conquista
  Volta Redonda|Voss|Wąbrzeźno|Wąchock|Waco|Wad Madani|Wadowice|Wafangdian|Wągrowiec|Wahiawa|Wailuku
  Wakayama|Wakefield|Wałbrzych|Wałcz|Walvis Bay|Wanzhou|Warangal|Warka|Warri|Warta|Wasilków|Wąsosz
  Waterbury|Waterford|Waterloo|Watford|Wau|Waukegan|Waukesha|Wausau|Wąwolnica|Węgliniec|Węgorzewo
  Węgorzyno|Węgrów|Weifang|Weihai|Weimar|Wejherowo|Welkom|Wellington|Wells|Wenatchee|Wenzhou
  West Hollywood|West Palm Beach|Westminster|Wexford|Whangārei|Wheeling|Whitehorse|Wiązów|Wichita
  Wichita Falls|Wick|Więcbork|Wielbark|Wieleń|Wielichowo|Wieliczka|Wieluń|Wieruszów|Wiesbaden|Wigan
  Wilamowice|Wilkes-Barre|Williamsport|Wilmington|Winchester|Windsor|Winnipeg|Winston-Salem|Winter Haven
  Winterthur|Wiskitki|Wisła|Wiślica|Witkowo|Witnica|Władysławowo|Wleń|Włocławek|Włodawa|Włodowice
  Wodzisław|Wodzisław Śląski|Wojcieszów|Wojkowice|Wojnicz|Wolbórz|Wolbrom|Wołczyn|Wolfsburg|Wolin
  Wollongong|Wołomin|Wołów|Wolsztyn|Wolverhampton|Worcester|Woźniki|Wrexham|Wrocław|Wronki|Września
  Wschowa|Wuhan|Wuhu|Wuppertal|Würzburg|Wuwei|Wuxi|Wuzhou|Wyrzysk|Wyśmierzyce|Wysoka|Wysokie Mazowieckie
  Wyszków|Wyszogród|Xai-Xai|Xiamen|Xiangtan|Xiangyang|Xianyang|Xichang|Xigazê|Xingtai|Xingyi|Xining
  Xinxiang|Xinyang|Xinyi|Xinyu|Xuancheng|Xuanhua|Xuchang|Xuzhou|Ya'an|Yakima|Yancheng|Yangjiang|Yangquan
  Yangzhou|Yanji|Yantai|Yaren|Yellowknife|Yeosu|Yibin|Yichang|Yichun|Yinchuan|Yingkou|Yiyang|Yogyakarta
  Yongzhou|Yonkers|Youngstown|Yuba City|Yueyang|Yulin|Yuma|Yuxi|Ząbki|Ząbkowice Śląskie|Zabłudów|Żabno
  Zabrze|Zadar|Żagań|Zagórów|Zagórz|Zahedan|Zakliczyn|Zaklików|Zakroczym|Zalewo|Zambrów|Zamość|Zaniemyśl
  Zaozhuang|Zaria|Żarki|Żarnów|Żarów|Żary|Zator|Zawadzkie|Zawichost|Zawidów|Zawiercie|Zbąszyń|Zbąszynek
  Zduńska Wola|Zduny|Zdzieszowice|Żelechów|Zelów|Żerków|Zermatt|Zgierz|Zgorzelec|Zhangjiakou|Zhangye
  Zhangzhou|Zhanjiang|Zhanyi|Zhaoqing|Zhaotong|Zhengzhou|Zhenjiang|Zhongli|Zhoukou|Zhucheng|Zhuhai
  Zhuozhou|Zhuzhou|Zibo|Ziębice|Zielona Góra|Zielonka|Zigong|Žilina|Zinder|Złocieniec|Złoczew|Złotoryja
  Złotów|Złoty Stok|Żmigród|Żnin|Znojmo|Zonguldak|Żory|Żukowo|Zunyi|Żuromin|Zuwara|Zwierzyniec|Zwoleń
  Zwolle|Żychlin|Żyrardów
`);

export const city={
  en:[...names(`
    Amsterdam|Berlin|Chicago|Dublin|Edinburgh|Florence|Geneva|Helsinki|Istanbul|Jakarta|Kyoto|London|Madrid
    New York|Oslo|Paris|Quito|Rome|Sydney|Tokyo|Utrecht|Vienna|Warsaw|Xi'an|York|Zürich
    Aachen|Abidjan|Abu Dhabi|Abuja|Acapulco de Juárez|Accra|Addis Ababa|Afyonkarahisar|Aguascalientes City
    Ahmedabad|Ajmer|Al Ain|Al Diwaniyah|Al Hillah|Al Hudaydah|Al Mansurah|Al-Ubayyid|Alesund|Alexandria
    Algiers|Allahabad|Almaty|Altay City|Amarah|Ancona|Andijan|Andorra la Vella|Antakya|Antananarivo|Antwerp
    Arkhangelsk|Arusha|Ashgabat|Assab|Astrakhan|Aswan|Asyut|Baghdad|Bahir Dar|Bandar Abbas|Bangalore|Bangui
    Banjul|Baranavichy|Bareilly|Barnaul|Barysaw|Basel|Batangas City|Bauchi|Beijing|Beirut|Bejaïa|Belgorod
    Belgrade|Bellary|Benghazi|Beni Suef|Benin City|Berdiansk|Bern|Berne|Bethlehem|Bhilai|Biên Hòa
    Bila Tserkva|Birjand|Bishkek|Blagoveshchensk|Blida|Bobo Dioulasso|Bodo|Bogotá|Bokhtar|Bologna|Bolzano
    Bombay|Botoșani|Brăila|Brașov|Bratislava|Bratsk|Bremen|Bruges|Brugge|Brussels|Bryansk|Bucharest|Budapest
    Bujumbura|Bukhara|Buraidah|Busan|Cádiz|Cairo|Calcutta|Campos dos Goytacazes|Cape Town|Cartagena
    Castelló de la Plana|Catania|Cayenne|Cebu City|Chandigarh|Chandrapur|Changhua|Chattogram|Cheboksary
    Chelyabinsk|Chennai|Cherepovets|Cherkasy|Chernihiv|Chernivtsi|Chiayi City|Chihuahua City|Chișinău|Chita
    Chlef|Choibalsan|Chongjin|Ciudad Nezahualcóyotl|Cluj-Napoca|Cochin|Cologne|Colombo|Conakry|Constanța
    Constantine|Copenhagen|Cotonou|Cottbus|Cracow|Craiova|Cumilla|Curitiba|Częstochowa|Damascus|Daugavpils
    Davangere|Davao City|Debrecen|Deir ez-Zor|Dire Dawa|Djenné|Djibouti|Dnipro|Donetsk
    Donostia-San Sebastián|Douala|Douma|Dresden|Drohobych|Dubai|Dubrovnik|Duhok|Dushanbe|Ekibastuz|Elbląg
    Erbil|Faisalabad|Faiyum|Focșani|Frankfurt an der Oder|Freiburg im Breisgau|Fuyang|Galați|Ganja|Gaya
    Gaza City|Gdańsk|Geneina|Genoa|Ghardaia|Ghent|Gomel|Gondar|Gothenburg|Göttingen|Granada|Guanajuato
    Guangzhou|Guatemala City|Gujranwala|Gwalior|Hague|Haifa|Haiphong|Hamhung|Hannover|Hanover|Hargeisa
    Havana|Helsingør|Hillah|Hiroshima|Ho Chi Minh City|Hofuf|Homs|Hong Kong|Horlivka|Hsinchu|Hualien City
    Hubli|Hyderabad|Iași|Iloilo City|Incheon|Inowrocław|Irkutsk|Ivano-Frankivsk|Ivanovo|Izhevsk|İzmir|İzmit
    Jabalpur|Jaffa|Jalalabad|Jalandhar|Jammu|Jeddah|Jeju|Jelenia Góra|Jerusalem|Jiaojiang|Jiayuguan City
    Jilin City|Jingmen City|Jodhpur|Jos|Juarez|Juba|Kaesong|Kaliningrad|Kaluga|Kamianets-Podilskyi|Karachi
    Karaj|Kashgar City|Kathmandu|Kaunas|Kazan|Kemerovo|Kermanshah|Khabarovsk|Kharkiv|Khartoum|Kherson
    Khmelnytskyi|Khomeyni Shahr|Khorramabad|Khovd|Khujand|Kiev|Kinshasa|Kirov|Kitakyūshū|Klaipėda|Klang|Kōbe
    Koblenz|Kochi|Košice|Kosti|Kraków|Krasnoyarsk|Kremenchuk|Kropyvnytskyi|Kryvyi Rih|Ksar el-Kebir|Kurnool
    Kut|Kuwait City|Kyiv|Kyzyl|Kyzylorda|Laayoune|Lahore|Lalitpur|Larissa|Lausanne|Le Havre|Leipzig
    León de Los Aldama|Lianshan|Liepāja|Linxia City|Lipetsk|Lisbon|Ljubljana|Lodz|Łódź|Los Ángeles|Lübeck
    Lublin|Lucerne|Ludhiana|Luhansk|Lutsk|Luxembourg|Luxor|Lviv|Lysychansk|Macao|Macau|Madurai|Mainz
    Makassar|Makhachkala|Makiivka|Maladziečna|Málaga|Malé|Mandalay|Mansoura|Marrakesh|Marseille|Mashhad
    Mawlamyine|Mazar-i-Sharif|Mazyr|Mbombela|Mecca|Medina|Mek'ele|Melaka City|Mengzi City|Messina
    Mexico City|Milan|Minsk|Minya|Miskolc|Moçâmedes|Mogadishu|Mogilev|Monaco|Monte Carlo|Moscow|Mulhouse
    Mumbai|Munich|Muradabad|Murcia|Murmansk|Muscat|Mykolaiv|Mymensingh|Mysuru|N'Djamena|Naberezhnye Chelny
    Nagoya|Najaf|Najran|Nalchik|Nampho|Nanded|Nanjing|Narvik|Nasiriya|Nazareth|Nellore|New Delhi|New Orleans
    New Taipei|New York City|Nice|Nicosia|Nizhny Novgorod|Nizhny Tagil|Nizhyn|Norilsk|Nouadhibou|Nouakchott
    Novokuznetsk|Novosibirsk|Nuremberg|Nusaybin|Nyala|Oaxaca de Juárez|Odesa|Olomouc|Olsztyn|Orléans|Orsha
    Oryol|Osh|Oskemen|Osogbo|Ostend|Ostrava|Ouagadougou|Oxford|Padua|Pamplona|Panevezys|Parepare|Pavlodar
    Peking|Pematangsiantar|Peshawar|Petropavlovsk-Kamchatsky|Petrozavodsk|Philadelphia|Pilsen|Pingtung City
    Pinsk|Piraeus|Pisa|Pitești|Pleven|Ploiești|Plovdiv|Plzeň|Poltava|Pondicherry|Potsdam|Prague|Pristina
    Pskov|Puebla City|Pyongyang|Qatif|Qazvin|Qena|Qom|Quebec City|Quetta|Qui Nhơn|Rahim Yar Khan
    Rajamahendravaram|Rajkot|Rajshahi|Rangoon|Rasht|Ravenna|Regensburg|Reggio Calabria|Rhodes|Riga|Rivne
    Riyadh|Rostov-on-Don|Rourkela|Rudniy|Ryazan|Sagar|Saigon|Saint Petersburg|Salamanca|Samarkand|San Jose
    San Juan de Pasto|San Sebastian|Sana'a|Sanaa|Sanandaj|Santa Cruz de la Sierra|Santiago de Querétaro
    Sarajevo|Saransk|Saratov|Semey|Seoul|Sevastopol|Seville|Sfax|Shanghai|Sharjah|Sheikhupura|Shiraz
    Shymkent|Sialkot|Šiauliai|Sibiu|Simferopol|Singapore|Sinuiju|Smolensk|Sochi|Sohag|Sousse
    Sri Jayawardenepura Kotte|Srinagar|St Petersburg|Stavropol|Stockholm|Strasbourg|Suceava|Sulaymaniyah
    Sunchon|Surabaya|Świnoujście|Syracuse|Szczecin|Szeged|Ta'if|Tabriz|Taichung|Taipei|Tambov|Tangier
    Taranto|Tarsus|Tashkent|Taza|Tehran|Tel Aviv|Ternopil|The Hague|Thessaloniki|Tianjin|Tirunelveli|Tirupur
    Tolyatti|Toruń|Trento|Trichy|Trier|Trieste|Tripoli|Tromso|Tula|Turin|Türkmenbaşy|Turpan|Tver|Tyumen
    Udaipur|Ulaanbaatar|Ulan Bator|Ulan Hot|Ulan-Ude|Ulyanovsk|Urumqi|Ustka|Uzhhorod|Van|Vancouver|Varanasi
    Vatican City|Venice|Verona|Vientiane|Vijayawada|Vilnius|Vinnytsia|Vitebsk|Vitoria-Gasteiz|Vladikavkaz
    Vladimir|Vladivostok|Volgograd|Vologda|Volos|Volzhsky|Vorkuta|Voronezh|Washington|Washington D.C.
    Washington DC|Windhoek|Wonsan|Xalapa|Xian|Xiantao City|Yakutsk|Yamoussoukro|Yangon|Yaoundé|Yaroslavl
    Yazd|Yekaterinburg|Yerevan|Yining City|Yizhou|Yogyakarta City|Yokohama|Yoshkar-Ola|Yumen City
    Yuzhno-Sakhalinsk|Zagreb|Zakopane|Zamboanga City|Zanjan|Zanzibar City|Zaporizhzhia|Zaragoza|Zarqa
    Zhytomyr|Zlín|Żywiec
  `),...common],
  pl:[...names(`
    Ateny|Berlin|Częstochowa|Dublin|Elbląg|Florencja|Gdańsk|Helsinki|Inowrocław|Jelenia Góra|Kraków|Lublin
    Łódź|Madryt|Nowy Jork|Olsztyn|Paryż|Quito|Rzym|Szczecin|Świnoujście|Toruń|Ustka|Vancouver|Warszawa|Xi'an
    York|Zakopane|Żywiec
    Abidżan|Abu Zabi|Abudża|Ad-Diwanijja|Addis Abeba|Adźmer|Afyon|Aguascalientes|Ahmadabad|Akra|Akwizgran
    Al-Ajn|Al-Bulajda|Al-Dżunajna|Al-Hilla|Al-Hudajda|Al-Hufuf|Al-Kasr al-Kabir|Al-Katif|Al-Kut|Al-Mansura
    Al-Minja|Al-Ubajid|Al-Ujun|Aleksandria|Algier|Altay|Ałmaty|Amara|Amsterdam|An-Nadżaf|Andiżan|Andora
    Ankona|Antananarywa|Antiochia|Antwerpia|Archangielsk|Arusza|As-Sulajmanijja|Asab|Asjut|Astrachań|Asuan
    Asyż|Aszchabad|At-Ta'if|Az-Zarka|Bagdad|Bahyr Dar|Ballari|Bandar-e Abbas|Bandżul|Bangi|Bani Suwajf
    Bańska Bystrzyca|Baranowicze|Bareli|Barnauł|Batangas|Bauczi|Bazylea|Bejrut|Belgrad|Bengazi|Benin
    Berdiańsk|Berno|Betlejem|Bhilaj Nagar|Biała Cerkiew|Bidżaja|Biełgorod|Biên Hoà|Birdżand|Biszkek
    Błagowieszczeńsk|Bobo-Dioulasso|Bobrujsk|Bochtar|Bogota|Bolonia|Bombaj|Borysów|Botoszany|Brack|Braiła
    Braszów|Bratysława|Brema|Briańsk|Brugia|Bruksela|Brunszwik|Brześć|Buchara|Budapeszt|Bukareszt|Burajda
    Bużumbura|Campos|Cartagena de Indias|Castellón de la Plana|Celaya|Ch'ŏngjin|Chabarowsk|Charków|Chartum
    Chersoń|Chicago|Chihuahua|Chmielnicki|Chociebuż|Chodżent|Chomejniszahr|Chorramabad|Czandigarh|Czeboksary
    Czedżu|Czelabińsk|Czerepowiec|Czerkasy|Czernihów|Czerniowce|Czeski Cieszyn|Czeskie Budziejowice
    Czojbalsan|Czyta|Ćandrapur|Ćennaj|Ćottogram|Đà Nẵng|Dahuk|Dajr az-Zaur|Damaszek|Dawangere|Debreczyn
    Dire Daua|Dniepr|Donieck|Drezno|Drohobycz|Duala|Dubaj|Dubrownik|Duma|Duszanbe|Dyneburg|Dźalandhar
    Dźodhpur|Dżabalpur|Dżakarta|Dżalalabad|Dżammu|Dżenne|Dżibuti|Dżos|Dżuba|Dżudda|Edynburg|Erywań
    Fajsalabad|Fajum|Filadelfia|Florence|Fokszany|Frankfurt nad Menem|Frankfurt nad Odrą|Fryburg
    Fryburg Bryzgowijski|Gaja|Gałacz|Gandawa|Gandża|Genewa|Genua|Getynga|Ghardaja|Gonder|Gorłówka|Göteborg
    Grenada|Gudźranwala|Gwalijar|Gwatemala|Haga|Hajdarabad|Hajfa|Hajfong|Hamhŭng|Hami|Hanower|Hargejsa
    Hawana|Hawr|Hims|Hiroszima|Homel|Hongkong|Hualian|Hubli-Dharwar|Iloilo|Inczon|Irbil|Irkuck
    Iwano-Frankiwsk|Iwanowo|Izmit|Iżewsk|Jafa|Jakuck|Jalapa Enriques|Jamusukro|Jassy|Jaunde|Jazd
    Jekaterynburg|Jekybastuz|Jerozolima|Jiaojing|Jiayi|Jiayuguan|Jilin|Jingmen|Jinxi|Jokohama|Joszkar-Oła
    Jużnosachalińsk|Kadyks|Kaesŏng|Kair|Kajenna|Kalkuta|Kaługa|Kamieniec Podolski|Kanton|Kapsztad|Karaczi
    Karadż|Karlowe Wary|Karnulu|Karszy|Kartagena|Karwina|Kaszgar|Katania|Katmandu|Kazań|Kazwin|Kelang
    Kemerowo|Kermanszah|Kijów|Kilonia|Kina|Kinszasa|Kioto|Kirow|Kiszyniów|Kitakiusiu|Kluż|Kluż-Napoka
    Kłajpeda|Kobdo|Koblencja|Koczin|Kolombo|Kolonia|Kom|Konakry|Konstanca|Konstancja|Konstantyna|Kopenhaga
    Kordoba|Kosice|Kotonu|Kowno|Krajowa|Krasnojarsk|Kropywnycki|Królewiec|Krzemieńczuk|Krzywy Róg|Kumilla
    Kurytyba|Kusti|Kuwejt|Kweta|Kyzył|Kyzyłorda|Lahaur|Larisa|Linxia|Lipawa|Lipieck|Lisiczańsk|Lizbona
    Londyn|Lozanna|Lubeka|Lublana|Lucerna|Ludhijana|Luksemburg|Luksor|Lwów|Łuck|Ługańsk|Machaczkała|Maduraj
    Makasar|Makau|Makiejewka|Malaga|Malakka|Male|Mandalaj|Maradi|Marrakesz|Marsylia|Maskat|Mazar-i Szarif
    Mediolan|Medyna|Mekelie|Mekka|Meksyk|Mengzi|Mesyna|Meszhed|Mikołajów|Miluza|Mińsk|Miszkolc|Mogadiszu
    Moguncja|Mohylew|Mojmonszinho|Mołodeczno|Monachium|Monako|Moradabad|Moskwa|Mozyrz|Mulmejn|Mumbaj|Murcja
    Murmańsk|Nabierieżnyje Czełny|Nadżran|Nagoja|Nalczyk|Namibe|Namp'o|Nander|Nankin|Narwik|Nasirijja
    Nawakszut|Nawazibu|Nazaret|Ndżamena|Neapol|Nellur|Nelspruit|Nezahualcóyotl|Nicea|Nieżyn|Nijala|Nikozja
    Ninde|Nisibis|Niżny Nowogród|Niżny Tagił|Norylsk|Norymberga|Nowe Delhi|Nowe Tajpej|Nowokuźnieck
    Nowosybirsk|Nowy Orlean|Nowy Sad|Oaxaca|Oksford|Ołomuniec|Orlean|Orsza|Orzeł|Oshogbo|Öskemen|Oslo
    Ostenda|Ostrawa|Osz|Padwa|Pampeluna|Panama|Pare-Pare|Parnawa|Pasto|Patan|Pawłodar|Pecz|Pekin
    Pematang Siantar|Peszawar|Pietropawłowsk Kamczacki|Pietrozawodsk|Pingdong|Pińsk|Pireus|Piteszti|Piza
    Pjongjang|Plewen|Ploeszti|Płowdiw|Poczdam|Połtawa|Poniewież|Praga|Prayagraj|Prisztina|Psków|Puducherry
    Pusan|Québec City|Querétaro|Quy Nhơn|Radźkot|Radźszahi|Rahimjar Khan|Rajamandri|Rangun|Raszt|Ratyzbona
    Rawenna|Reggio di Calabria|Rejkiawik|Riazań|Rijad|Rodos|Rostów nad Donem|Równe|Rudnyj|Rurkela|Ryga
    Safakis|Saidu|Saint Charles|Sajgon|Salamanka|Saloniki|Samarkanda|San Sebastián|Sana|Sanandadż
    Sankt Petersburg|Santa Rosa de Toay|Saragossa|Sarajewo|Sarańsk|Saratów|Saugor|Sauhadż|Segedyn|Selam
    Semej|Seul|Sewastopol|Sewilla|Shache|Sijalkot|Singapur|Sinŭiju|Smoleńsk|Soczi|Sri Dźajawardanapura Kotte
    Stambuł|Stawropol|Strasburg|Suczawa|Sunch'ŏn|Surabaja|Susa|Sybin|Sydney|Symferopol|Syrakuzy|Szalif
    Szanghaj|Szardża|Szarm el-Szejk|Szawle|Sziraz|Sztokholm|Szymkent|Śekhupura|Śrinagar|Taizhong|Tajpej
    Tallin|Tambow|Tanger|Tarent|Tarnopol|Tars|Taszkent|Tebriz|Teheran|Tel Awiw|Tel Awiw-Jafa|Tiencin
    Tiruchirapalli|Tirunelweli|Tiruppur|Tiumeń|Togliatti|Tokio|Trewir|Triest|Trnawa|Troki|Trydent|Trypolis
    Tulon|Tuluza|Tuła|Turfan|Turkmenbaszy|Turyn|Twer|Udajpur|Ulanhot|Uljanowsk|Ułan Bator|Ułan Ude|Urumczi
    Utrecht|Użhorod|Vitória|Wadżda|Wagadugu|Walencja|Wan|Waranasi|Warna|Waszyngton|Waszyngton DC|Watykan
    Wenecja|Werona|Wersal|Widźajawada|Wiedeń|Wientian|Wilno|Windhuk|Winnica|Witebsk|Władykaukaz|Władywostok
    Włodzimierz|Wolos|Wołgograd|Wołogda|Wołżski|Wŏnsan|Workuta|Woroneż|Xiantao|Xinzhu|Yining|Yumen|Zagrzeb
    Zamboanga|Zandżan|Zanzibar|Zaporoże|Zhanghua|Zlin|Zurych|Żylina|Żytomierz
  `),...common]
};
