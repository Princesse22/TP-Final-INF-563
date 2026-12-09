// Fabrique des nombres "au hasard", mais toujours les memes pour une meme graine.
export function creerHasard(graine: number) {
  let valeur = graine;

  // Chaque appel donne un nouveau nombre entre 0 et 1
  return function () {
    valeur = (valeur * 16807) % 2147483647;
    return valeur / 2147483647;
  };
}

// Donne un point GPS au hasard dans une zone (par defaut : toute la Terre)
export function pointAuHasard(hasard: () => number, latMin = -90, latMax = 90, lonMin = -180, lonMax = 180) {
  const lat = latMin + (latMax - latMin) * hasard();
  const lon = lonMin + (lonMax - lonMin) * hasard();
  return { lat: lat, lon: lon };
}