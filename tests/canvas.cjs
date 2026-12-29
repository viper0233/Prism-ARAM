// Windows may provide the SC fonts under shorter family names.
const canvas = require('@napi-rs/canvas');
if (process.platform === 'win32') {
  const fonts = canvas.GlobalFonts;
  for (const face of ['Sans', 'Serif']) {
    const full = 'Noto ' + face + ' CJK SC', local = 'Noto ' + face + ' SC';
    if (!fonts.has(full) && fonts.has(local)) {
      if (!fonts.setAlias(local, full)) throw new Error('Cannot register ' + local);
      console.log('Test font:', full, '->', local);
    }
    if (!fonts.has(full)) throw new Error('Missing test font: ' + full + ' or ' + local);
  }
}
module.exports = canvas;
