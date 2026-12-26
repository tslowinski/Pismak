// The font name and glyphs are user input. Keep all URLs and CSS identifiers fixed.
// Nazwa i znaki pochodzą od użytkownika. Adresy i identyfikatory CSS są stałe.
const html = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const css = `@font-face {
  font-family: "PismakHand";
  src: url("./hand.woff2") format("woff2"),
       url("./hand.woff") format("woff");
  font-display: swap;
  font-weight: 400;
  font-style: normal;
}

.pismak-hand {
  font-family: "PismakHand", cursive;
  font-synthesis: none;
}
`;

export function webExample(ui, t, title, characters) {
  const encode = (s) => new TextEncoder().encode(s);
  const name = html(title.trim() || "Pismak");
  const sample = html([...new Set(characters)].join(" "));
  return {
    "font.css": encode(css),
    "index.html": encode(`<!doctype html>
<html lang="${ui}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; base-uri 'none'">
  <title>${name} · Pismak</title>
  <link rel="stylesheet" href="./font.css">
  <style>
    :root { color-scheme: light dark; font: 110%/1.6 system-ui, sans-serif; }
    body { max-width: 46rem; margin: 6vh auto; padding: 0 1rem; overflow-wrap: anywhere; }
    h1 { line-height: 1.15; font-size: clamp(2rem, 8vw, 3rem); }
    textarea { display: block; width: 100%; box-sizing: border-box; margin: .5rem 0 2rem;
      padding: 1rem; border: 1px solid; border-radius: .6rem; font-size: clamp(2rem, 6vw, 3.5rem);
      line-height: 1.6; min-height: 38vh; resize: vertical; }
    pre { white-space: pre-wrap; padding: 1rem; background: #80809020; border-radius: .6rem; }
  </style>
</head>
<body>
  <main>
    <h1>${name}</h1>
    <label for="sample">${html(t("webSample"))}</label>
    <textarea id="sample" dir="auto" class="pismak-hand" spellcheck="false">${sample}</textarea>
    <h2>${html(t("webEmbed"))}</h2>
    <p>${html(t("webHelp"))}</p>
    <pre><code>&lt;link rel="stylesheet" href="./font.css"&gt;</code></pre>
    <pre><code>&lt;p class="pismak-hand"&gt;${html([...new Set(characters)].slice(0, 8).join(" "))}&lt;/p&gt;</code></pre>
  </main>
</body>
</html>
`),
  };
}
