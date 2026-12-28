[out:json][timeout:120][bbox:6.9140,79.8360,6.9360,79.8620];
(
  way[building]; relation[building];
  way["building:part"];
  way[highway]; way[railway];
  way[natural]; relation[natural];
  way[water]; way[waterway]; relation[waterway];
  way[leisure]; relation[leisure];
  way[landuse]; relation[landuse];
  way[amenity]; way[tourism]; way[man_made]; way[place];
  node[name]; node[highway]; node[natural=tree]; node[railway];
);
out body geom qt;
