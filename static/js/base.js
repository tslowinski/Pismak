// Prefer the closest drawn letter, including partially accented Vietnamese.
// Najpierw szukaj najbliższej litery, również z częścią akcentów.
const stroked = {
  Ł: "L",
  ł: "l",
  Ø: "O",
  ø: "o",
  Đ: "D",
  đ: "d",
  Ħ: "H",
  ħ: "h",
  Ŧ: "T",
  ŧ: "t",
};
export function baseGlyph([char, variant], entries) {
  if (!/^\p{L}$/u.test(char)) return;
  const [root, ...marks] = [...char.normalize("NFD")];
  const candidates = new Set();
  if (
    /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]$/u.test(root) &&
    marks.length
  ) {
    for (let i = marks.length - 1; i >= 0; i--) {
      const shorter = (
        root + marks.filter((_, index) => index !== i).join("")
      ).normalize("NFC");
      if ([...shorter].length === 1) candidates.add(shorter);
    }
    candidates.add(root);
  }
  if (stroked[root]) candidates.add(stroked[root]);
  for (const candidate of candidates) {
    const matches = entries.filter(([c, , g]) => c === candidate && !g.warn);
    if (matches.length)
      return matches.find(([, v]) => v === variant) ?? matches[0];
  }
}
