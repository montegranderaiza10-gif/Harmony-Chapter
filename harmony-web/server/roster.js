const ROSTER_VERSION = 'v1';
const ROSTER = [
  { batch: 'Founding Members', date: null, members: [
    ['Romeo', '', 'Rey'], ['Luis', '', 'Lamar'], ['Edwin', '', 'Cedo'], ['Engilbert', '', 'Santos'] ] },
  { batch: 'Batch Mabalasik (Pioneering Batch)', date: null, members: [
    ['Jherome', 'Jai', 'Villamer'], ['Argie', 'Gie', 'Villamer'], ['Ronaldo', 'Naldo', 'Rey'],
    ['Nongnong', 'Nong', 'Ravago'], ['Andrea', 'Faith', 'Aycardo'] ] },
  { batch: 'Transferee', from: 'UNC Chapter', date: '2011-12-14', members: [['Ma. Rebecca N.', '', 'Gonzales']] },
  { batch: '2nd Batch', date: '2011-12-14', members: [
    ['Manuel', 'Val', 'Delos Santos'], ['Anjo', 'Jo', 'Petena'], ['Alvin', 'Vin', 'Narce'], ['Derick', 'Rick', 'Dela Torre'] ] },
  { batch: 'Transferee', from: 'Puro Chapter', date: null, members: [['Welson', '', 'Lomaniog']] },
  { batch: 'Batch 02', date: '2012-02-08', members: [
    ['Angelo', 'Ken', 'Belga'], ['Anthony', 'Tony', 'Dela Fuente'], ['Patrick', 'Pat', 'Felices'] ] },
  { batch: 'Transferee', from: 'Poblacion Chapter', date: '2012-02-18', members: [['Jovel', '', 'Ramaccosa']] },
  { batch: 'Batch 03', date: '2012-04-15', members: [
    ['Ian', 'Yana', 'Cedo'], ['Iber', 'Ber', 'Bangga'], ['Raul', 'John', 'Bern'], ['Niño', '', 'Taño'] ] },
  { batch: 'Batch 04', date: '2012-06-24', members: [['Jovelito R.', '', 'Peragosh'], ['Alvin', '', 'Rivera']] },
  { batch: 'Batch 05', date: '2012-07-17', members: [
    ['Josephine R.', '', 'Barcelina'], ['Ronnie', '', 'Agricula'], ['Nhorwin', '', 'Hernandez'], ['Rinald', '', 'Sison'] ] },
  { batch: 'Transferee', from: 'PUP Chapter Ragay', date: '2012-08-25', members: [['Roselyn', '', 'Anol']] },
  { batch: 'Batch 06', date: '2013-09-24', members: [['Wilson', '', 'Langga'], ['Cristian Rey', '', 'Atanacio'], ['Alvin', '', 'Nantes']] },
  { batch: 'Batch 07', date: null, members: [
    ['Gilbert', '', 'Valenciano'], ['Paul', '', 'Salva'], ['Mark Francis', '', 'Lioc'], ['Jerald', '', 'Bermundo'], ['Raul', '', 'Berin'] ] },
  { batch: 'Batch 08', date: '2014-04-13', members: [
    ['Cristian', '', 'Bansol'], ['Albert', '', 'Pajardo'], ['Mike', '', 'Cantor'], ['Richard', '', 'Deceda'], ['Nelson', '', 'De Pablo'],
    ['Sanital', '', 'Montemayor'], ['Niño', '', 'Sommel'], ['Jonnel', '', 'Otaulaga'], ['Dave', '', 'Madulara'] ] },
  { batch: 'Batch Aptirodyte', date: '2016-03-06', members: [
    ['Jack', '', 'Salva'], ['Jonhjec', '', 'Estrella'], ['Jimboy', '', 'Salva'], ['John Xandrex', '', 'Ibarra'], ['Ana Marie', '', 'Felices'] ] },
  { batch: 'Batch Lion King & Queen', date: '2019-03-13', members: [
    ['Joseph S.', '', 'Nalimutan Jr.'], ['John Anthony M.', '', 'Ferrer'], ['Janmar B.', '', 'Cortez'], ['Johnver M.', '', 'Lozo'],
    ['John Leo', '', 'Laguidao'], ['Jr.', '', 'Salva'] ] },
  { batch: 'Batch Aslant', date: null, members: [
    ['Adrian', '', 'Gasco'], ['Rovic', '', 'Amisola'], ['Chester', '', 'De Lumen'], ['Joshua', '', 'Tendero'], ['Rica', '', 'Felizardo'],
    ['Lance', '', 'Lamar'], ['Dany Boy', '', 'Deña'], ['Marvin', '', 'Cortez'], ['Calleso', '', 'Redel'], ['Lito', '', 'Palo'] ] },
  { batch: 'Batch White Lion', date: '2019-06-01', members: [
    ['Maria Victoria', '', 'Manzano'], ['Venus', '', 'Victa'], ['John Christopher', '', 'Atanacio'], ['John', '', 'Kalan'], ['Alvin', '', 'Narce'] ] },
  { batch: 'Batch Black Bird', date: null, members: [
    ['Posavelle', '', 'Banares'], ['Rommel', '', 'Labriaga'], ['Macario', '', 'Avousto'], ['Damian', '', 'Calimosa'],
    ['Jeffrey', '', 'Adan'], ['John Christian', '', 'Mendez'], ['Jhomar', '', 'Beraquit'] ] },
  { batch: 'Batch Manok na Pula', date: null, members: [
    ['Jan Eric', '', 'Villafuerte'], ['Mark Anthony', '', 'Brosola'], ['Kevin John', '', 'Delfin'], ['Ernesto', '', 'Floresca'],
    ['Leonil', '', 'Colansa'], ['Marion', '', 'Tunay'], ['Ronel', '', 'Aben'], ['Rovic', '', 'Patungan'], ['Andrei', '', 'Cordero'],
    ['Jimboy', '', 'Salvador'], ['Jonel', '', 'Peñaredondo'], ['Daisy', '', 'San Sebastian'], ['Alexis', '', 'Rivera'] ] },
  { batch: 'Batch New Year Survivor', date: '2020-01-03', members: [
    ['Alex', '', 'Niño'], ['James Lester', '', 'Brosola'], ['Antoine Leo', '', 'Sambajon'], ['Noel', '', 'Bergino'],
    ['Jonathan', '', 'Lavarro'], ['Joshua', '', 'Vega'], ['Franco', '', 'Taño'] ] },
  { batch: 'Batch Corona', date: '2020-10-25', members: [
    ['Ophelia', '', 'Battuang'], ['Chikaina', '', 'Sta. Lara'], ['Cady', '', 'Muñez'], ['Jazrel Jake', '', 'Vargas'],
    ['Jaymon', '', 'Beraquit'], ['Carlito', '', 'Avenilla'] ] },
  { batch: 'Batch Aguinaldo', date: '2020-12-19', members: [
    ['Arvin', '', 'Mendez'], ['Jonel', '', 'Alvarez'], ['Jeffrey', '', 'Mkntero'], ['Nelson', '', 'Borromeo'],
    ['Jonathan', '', 'Marcaida'], ['Jay', '', 'Bermas'], ['Ariel', '', 'Espiritu'], ['Marty', '', 'Vargas'], ['John Cris', '', 'Allendres'],
    ['Jeffrey', '', 'Brillante'], ['Juny', '', 'Augusto'], ['Aries', '', 'Lomaniog'], ['John Albert', '', 'Oimedillo'],
    ['Jefferson', '', 'Adan'], ['Anthon', '', 'Bien'], ['Marison', '', 'Sanchez'], ['Angelina', '', 'Barreda'] ] },
  { batch: 'Batch Signage', date: null, members: [
    ['Rico', '', 'Camata'], ['Joshua', '', 'Acuña'], ['Ramon', '', 'Parma'], ['Angelo', '', 'Espenida'], ['John Rose', '', 'Consing'] ] },
  { batch: 'Batch NBA', date: null, members: [
    ['Jod', '', 'Paloma'], ['Alyza', '', 'Infante'], ['Enad', '', 'Dato'], ['Crescencio', '', 'Bermas'] ] },
  { batch: 'Batch Agua de Mayo', date: null, members: [
    ['Raiza', '', 'Felizardo'], ['Mary Claire', '', 'Rey'], ['Ramon', '', 'Rey'], ['Trixie', '', 'Cueba'], ['Joysa', '', 'Canaveral'] ] },
];

if (typeof module !== 'undefined') module.exports = { ROSTER, ROSTER_VERSION };
