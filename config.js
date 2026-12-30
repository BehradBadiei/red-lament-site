// The only file to change when a new version is ready or a link is known.
// A link that is empty ("") shows "به‌زودی" / "Coming soon" on the page. The page never guesses a link.
window.SITE = {
  version: "0.1.0",
  sizeMB: 104,
  file: "The-Red-Lament-Playtest-0.1.0-Windows.zip",
  sha256: "0b236311ab128a965920a476295d4943b9102cd257c19eefb15bb0305b221f9b",

  // Paste the address of the game zip from your GitHub Release into the first url, for example
  // https://github.com/USERNAME/REPOSITORY/releases/latest/download/The-Red-Lament-Playtest-0.1.0-Windows.zip
  // While it is empty, the page shows "Coming soon". Further links that are not empty are listed under the button.
  links: [
    { url: "https://github.com/BehradBadiei/red-lament-site/releases/download/v0.1.0/The-Red-Lament-Playtest-0.1.0-Windows.zip", fa: "لینک اصلی", en: "Main link" },
    { url: "", fa: "لینک کمکی", en: "Mirror" }
  ]
};
