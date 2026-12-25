// Add a trip by adding a line: [name, country, latitude, longitude]
// The state or province is worked out from the coordinates.
// A new country also needs an outline in maps/ and a line in MAPS below.

export const BEEN = [
  ["Toronto", "Canada", 43.653, -79.383],
  ["Niagara Falls", "Canada", 43.09, -79.09],
  ["Montreal", "Canada", 45.502, -73.567],
  ["Quebec City", "Canada", 46.813, -71.208],
  ["Vancouver", "Canada", 49.246, -123.1],
  ["Whistler", "Canada", 50.116, -122.957],
  ["Banff", "Canada", 51.178, -115.571],
  ["Fredericton", "Canada", 45.964, -66.643],
  ["Saint John", "Canada", 45.29, -66.07],
  ["Moncton", "Canada", 46.088, -64.778],
  ["Charlottetown", "Canada", 46.25, -63.14],
  ["Halifax", "Canada", 44.66, -63.6],
  ["St. John's", "Canada", 47.55, -52.74],

  ["Detroit", "United States", 42.345, -83.07],
  ["Mackinaw City", "United States", 45.765, -84.735],
  ["Holland", "United States", 42.788, -86.1],
  ["Chicago", "United States", 41.87, -87.66],
  ["New York", "United States", 40.75, -73.9],
  ["Buffalo", "United States", 42.89, -78.84],
  ["Boston", "United States", 42.35, -71.09],
  ["Philadelphia", "United States", 39.96, -75.17],
  ["Pittsburgh", "United States", 40.44, -79.99],
  ["Washington, DC", "United States", 38.905, -77.03],
  ["New Orleans", "United States", 29.96, -90.08],
  ["Phoenix", "United States", 33.448, -112.074],
  ["Denver", "United States", 39.739, -104.99],
  ["Colorado Springs", "United States", 38.834, -104.821],
  ["Los Angeles", "United States", 34.052, -118.243],
  ["San Diego", "United States", 32.75, -117.13],
  ["San Francisco", "United States", 37.76, -122.44],
  ["San Jose", "United States", 37.338, -121.886],

  ["Shanghai", "China", 31.2, 121.45],
  ["Nanjing", "China", 32.06, 118.79],
  ["Xi'an", "China", 34.341, 108.94],

  ["Frankfurt", "Germany", 50.11, 8.682],
  ["Munich", "Germany", 48.137, 11.575],
  ["Prague", "Czechia", 50.08, 14.43],
  ["Vienna", "Austria", 48.208, 16.37],
  ["Paris", "France", 48.857, 2.352],
  ["Budapest", "Hungary", 47.498, 19.05],
  ["Brussels", "Belgium", 50.847, 4.357],

  ["Cusco", "Peru", -13.53, -71.967],
  ["Puerto Maldonado", "Peru", -12.594, -69.189],

  ["Cabo San Lucas", "Mexico", 22.9, -109.92],
];

// Places to go: [name, latitude, longitude]
export const NEXT = [
  ["Cape Town", -33.92, 18.42],
  ["Johannesburg", -26.2, 28.05],
  ["Victoria Falls", -17.93, 25.83],
  ["Morocco", 31.8, -7.1],
  ["Madagascar", -18.8, 46.9],
  ["Melbourne", -37.81, 144.96],
  ["Sydney", -33.87, 151.2],
  ["Tokyo", 35.68, 139.69],
  ["Seoul", 37.56, 126.98],
  ["Chengdu", 30.66, 104.07],
  ["Chongqing", 29.56, 106.55],
  ["Shenzhen", 22.54, 114.06],
  ["Hong Kong", 22.32, 114.17],
  ["Taipei", 25.04, 121.56],
  ["Buenos Aires", -34.6, -58.38],
  ["Singapore", 1.35, 103.82],
];

// country: [file in maps/, name used in the world map]
export const MAPS = {
  "Canada": ["canada", "Canada"],
  "United States": ["usa", "United States of America"],
  "China": ["china", "China"],
  "Germany": ["germany", "Germany"],
  "Czechia": ["czechia", "Czechia"],
  "Austria": ["austria", "Austria"],
  "France": ["france", "France"],
  "Hungary": ["hungary", "Hungary"],
  "Belgium": ["belgium", "Belgium"],
  "Peru": ["peru", "Peru"],
  "Mexico": ["mexico", "Mexico"],
};
