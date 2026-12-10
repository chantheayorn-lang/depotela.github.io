// រូបរាង (ថ្ងៃ / យប់)៖ ជម្រើសរក្សាទុកក្នុង browser នីមួយៗ (localStorage) ព្រោះអេក្រង់ និងពេលវេលាប្រើមិនដូចគ្នា
// ពណ៌ពិតនៅក្នុង app.css (:root[data-theme]) ឯកសារនេះគ្រាន់តែកំណត់ attribute data-theme
// auto = តាមឧបករណ៍ (មិនដាក់ attribute) · light = ថ្ងៃ · dark = យប់ · time = យប់ពី ១៨:០០ ដល់ ០៦:០០
let THEME = 'auto';
try {
  THEME = localStorage.getItem('depot-theme') || 'auto';
} catch (e) {} // browser ខ្លះបិទ localStorage៖ ប្រើ auto ដោយមិនរក្សាទុក
const themeNow = () => {
  if (THEME != 'time') return THEME;
  const h = new Date().getHours();
  return h >= 18 || h < 6 ? 'dark' : 'light';
};
const applyTheme = () => {
  const t = themeNow();
  if (t == 'light' || t == 'dark') document.documentElement.setAttribute('data-theme', t);
  else document.documentElement.removeAttribute('data-theme');
};
const setTheme = (t) => {
  THEME = ['auto', 'light', 'dark', 'time'].includes(t) ? t : 'auto';
  try {
    localStorage.setItem('depot-theme', THEME);
  } catch (e) {}
  applyTheme();
};
// រូបរាងពិតដែលកំពុងបង្ហាញ (light/dark) សម្រាប់ប៊ូតុងប្តូរលឿន
const themeIsDark = () => {
  const t = themeNow();
  return t == 'dark' || (t == 'auto' && typeof matchMedia == 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
};
applyTheme();
setInterval(() => THEME == 'time' && applyTheme(), 60000); // ម៉ោងប្រែ ដោយមិនចាំបាច់ refresh
