/** Name pools for generating fictional 1930s Americans. */
export type Origin = "anglo" | "scotsirish" | "irish" | "german" | "scandinavian" | "italian" | "slavic" | "jewish" | "french" | "hispanic" | "dutch";

export const SURNAMES: Record<Origin, string[]> = {
  anglo: ["Ashby", "Barlow", "Bentley", "Blanchard", "Bradford", "Brewster", "Calloway", "Carrington", "Chadwick", "Colby", "Cotton", "Crandall", "Dabney", "Denton", "Draper", "Eastman", "Ellsworth", "Fairbanks", "Fenwick", "Fletcher", "Fulton", "Gage", "Garland", "Gilmore", "Goodwin", "Hadley", "Halstead", "Hammond", "Harcourt", "Hartley", "Hastings", "Hollis", "Holt", "Huntley", "Kendall", "Kimball", "Lacey", "Langley", "Lathrop", "Lowell", "Mabry", "Marsh", "Merriwether", "Morrow", "Newcomb", "Norwood", "Oakes", "Packard", "Paxton", "Pemberton", "Pickett", "Prentiss", "Radford", "Ransom", "Redding", "Rutledge", "Sayre", "Sedgwick", "Shelby", "Sherwood", "Slocum", "Stanhope", "Starkweather", "Stoddard", "Talbot", "Thornton", "Tolliver", "Upshaw", "Wadsworth", "Waring", "Whitcombe", "Whitfield", "Winslow", "Woodbury", "Ainsworth", "Burwell", "Claiborne", "Dudley", "Faulkner", "Granger", "Hatcher", "Lyle", "Pettigrew", "Rowland", "Spurlock", "Tunstall", "Venable", "Wickliffe"],
  scotsirish: ["Abernathy", "Cathcart", "Dunlap", "Ferguson", "Gentry", "Gilchrist", "Guthrie", "Haskell", "Kincaid", "Lockhart", "Logan", "MacGregor", "McAlister", "McBride", "McClellan", "McCord", "McCrae", "McDowell", "McElroy", "McFarland", "McKee", "McLemore", "McRae", "Moffett", "Montgomery", "Ogilvie", "Pruitt", "Ramsay", "Sinnott", "Sproul", "Tate", "Witherspoon", "Blevins", "Cantrell", "Fentress", "Haney", "Jernigan", "Lusk", "Massengale", "Purcell", "Scruggs", "Tidwell", "Vardell", "Wofford"],
  irish: ["Brennan", "Cahill", "Callahan", "Concannon", "Conroy", "Costello", "Cronin", "Daley", "Delaney", "Doherty", "Donnelly", "Dougherty", "Driscoll", "Dwyer", "Fahey", "Fennelly", "Finnegan", "Flaherty", "Galvin", "Garrity", "Hanrahan", "Hennessy", "Keane", "Keogh", "Lanigan", "Lynch", "Mahoney", "Mulcahy", "Mulvaney", "Nolan", "O'Boyle", "O'Dea", "O'Hara", "O'Keefe", "O'Rourke", "Quigley", "Rafferty", "Regan", "Scanlon", "Sheehan", "Tierney", "Toomey", "Walsh-Duffy", "Whelan", "Gilhooley", "McGurk", "Phelan", "Corcoran"],
  german: ["Albrecht", "Bauer", "Brandt", "Eberhardt", "Engel", "Fassbender", "Fuchs", "Gerlach", "Hagedorn", "Hartmann", "Heilmann", "Hesse", "Hoffstetter", "Kessler", "Kraemer", "Lindemann", "Lutz", "Mueller-Graf", "Oberholtzer", "Pfeiffer", "Reinhold", "Ritter", "Rothfuss", "Schaefer", "Schlegel", "Schuler", "Steinbach", "Vogel", "Weiss", "Wendt", "Zimmerman", "Kuhlmann", "Sauer", "Dietrich", "Brueckner"],
  scandinavian: ["Aasen", "Berglund", "Dahlberg", "Ekstrom", "Fjelstad", "Gunderson", "Halvorsen", "Haugen", "Holmquist", "Iverson", "Johannsen", "Lindqvist", "Lunde", "Moen", "Nygaard", "Ostby", "Rasmussen", "Sandvik", "Sorlie", "Strand", "Thorsen", "Tollefson", "Vik", "Ystad"],
  italian: ["Abruzzo", "Bellini", "Bonaventura", "Caruso", "Castellano", "DeLuca", "Esposito", "Ferraro", "Galante", "Iacono", "Lombardi", "Marchetti", "Moretti", "Napolitano", "Pellegrino", "Rinaldi", "Santangelo", "Tedesco", "Vitale", "Zaccaro"],
  slavic: ["Bartosz", "Dvorak", "Halas", "Kaminski", "Kowalczyk", "Krol", "Novak", "Pawlak", "Sikora", "Sobczak", "Wojcik", "Zielinski", "Hruska", "Petrovich", "Maslanka"],
  jewish: ["Abramowitz", "Bernstein", "Blumenthal", "Feldman", "Ginsberg", "Halpern", "Kaplan", "Lefkowitz", "Mandelbaum", "Rosenthal", "Shapiro", "Sobel", "Weinstock", "Zuckerman", "Adler", "Lowenstein"],
  french: ["Arceneaux", "Boudreaux", "Broussard", "Comeaux", "Delahoussaye", "Fontenot", "Guidry", "Hebert", "LeBlanc", "Melancon", "Robichaux", "Thibodeaux", "Villere", "Duplantier"],
  hispanic: ["Baca", "Chavez-Luna", "Garza", "Lucero", "Montoya", "Otero", "Salazar", "Trujillo", "Vigil", "Archuleta"],
  dutch: ["Brinckerhoff", "Schuyler", "TenEyck", "VanBuskirk", "VanderMeer", "VanHorne", "Wyckoff", "Voorhees"],
};

export const FIRST_MALE: Record<Origin, string[]> = {
  anglo: ["Addison", "Alonzo", "Amos", "Asa", "Augustus", "Benjamin", "Calvin", "Chauncey", "Clarence", "Cyrus", "Edgar", "Edwin", "Elbert", "Elihu", "Elmer", "Everett", "Ezra", "Franklin", "Grover", "Harold", "Homer", "Horace", "Hiram", "Ira", "Jasper", "Josiah", "Lemuel", "Lucius", "Luther", "Marcus", "Milton", "Nathaniel", "Oliver", "Orville", "Percival", "Rufus", "Silas", "Stanley", "Thaddeus", "Theodore", "Walter", "Warren", "Wilbur", "Willard", "Winfield"],
  scotsirish: ["Absalom", "Beauregard", "Braxton", "Clement", "Duncan", "Ephraim", "Forrest", "Hamilton", "Hollis", "Jefferson", "Lafayette", "Leonidas", "Marion", "Pleasant", "Reuben", "Thurman", "Ulysses", "Wade", "Zebulon", "Cullen", "Tolbert"],
  irish: ["Bartholomew", "Cornelius", "Dennis", "Edmund", "Francis", "Gerald", "Hugh", "Jeremiah", "Lawrence", "Martin", "Matthew", "Michael", "Owen", "Patrick", "Terence", "Thomas", "Timothy", "Vincent"],
  german: ["Adolph", "August", "Conrad", "Emil", "Ferdinand", "Gustav", "Herman", "Karl", "Ludwig", "Otto", "Rudolph", "Werner"],
  scandinavian: ["Anders", "Bjorn", "Einar", "Haakon", "Lars", "Magnus", "Nils", "Olaf", "Sven", "Thorvald"],
  italian: ["Angelo", "Carmine", "Dominic", "Giuseppe", "Leonardo", "Salvatore", "Vito"],
  slavic: ["Anton", "Casimir", "Jozef", "Stanislaus", "Vaclav", "Wladyslaw"],
  jewish: ["Abraham", "Emanuel", "Isidore", "Jacob", "Meyer", "Morris", "Nathan", "Samuel", "Sol"],
  french: ["Alcide", "Armand", "Gaston", "Hippolyte", "Lucien", "Octave", "Placide", "Theophile"],
  hispanic: ["Dionisio", "Eusebio", "Jose", "Manuel", "Octaviano", "Rafael", "Venceslao"],
  dutch: ["Cornelius", "Hendrick", "Jacobus", "Pieter", "Rensselaer"],
};

export const FIRST_FEMALE = ["Adelaide", "Beatrice", "Clara", "Edith", "Florence", "Genevieve", "Harriet", "Ida", "Josephine", "Lavinia", "Mabel", "Minerva", "Ruth", "Winifred"];

export const NICKNAMES = ["Big Jim", "Cotton", "Judge", "Doc", "Colonel", "Uncle Joe", "Sunny", "Iron Mike", "Pitchfork", "Silent", "Happy", "Red", "Boss", "Parson", "Dutch", "Whispering", "Two-Gun", "Old Hickory Jr.", "Cap'n", "Brick"];

/** Surnames of famous real 1930s figures: never generate these. */
export const BLOCKLIST = new Set(
  "Roosevelt Hoover Long Coughlin Townsend Garner LaFollette Norris Borah Wagner Byrd Glass Rayburn Bankhead Pendergast Hague Curley Hughes Roberts Brandeis Cardozo McReynolds Sutherland VanDevanter Perkins Ickes Hopkins Morgenthau Farley Hull Moley Tugwell Bilbo Talmadge Sinclair Browder Landon Knox Vandenberg Nye McNary Taft Wheeler Pittman Barkley Connally Shipstead Cutting Costigan Truman Dies Smith Lewis Green Kelly Johnson Robinson Harrison Thomas Wallace Black Stone Butler Murphy Olson Lehman Ritchie Baker Raskob Shouse Hearst Ford Mellon Kennedy".split(" "),
);
