'use strict';
// ការគណនា និងពិនិត្យស្តុក
const { E } = require('./util');
const { db } = require('./db');

// ស្តុកសល់ = ស្តុកដើម + ទិញចូល (ទទួលរួច) − លក់ ± កែសម្រួល (រូបមន្តដូចក្នុងទំព័រ)
const stockStmt = db.prepare(`
  SELECT f.id, f.name, f.capacity, s.sold,
    f.opening_stock - s.sold
    + (SELECT COALESCE(SUM(liters), 0) FROM purchases WHERE fuel_id = f.id AND status = 'ទទួលរួច')
    + (SELECT COALESCE(SUM(liters), 0) FROM stock_adjustments WHERE fuel_id = f.id) AS stock
  FROM fuels f
  JOIN (SELECT f2.id, COALESCE(SUM(x.liters), 0) AS sold FROM fuels f2 LEFT JOIN sales x ON x.fuel_id = f2.id GROUP BY f2.id) s ON s.id = f.id`);
const stockByFuel = () => new Map(stockStmt.all().map(r => [r.id, r]));
// បដិសេធ បើការរក្សាទុកនេះ (លក់ កែតម្រូវស្តុក លុប/កែការទិញ) ធ្វើឲ្យស្តុកអវិជ្ជមាន ឬអវិជ្ជមានខ្លាំងជាងមុន
// ឬធ្វើឲ្យស្តុកលើសចំណុះធុង (ទិញចូល កែតម្រូវ +) ។ ស្តុកដែលខុសស្រាប់ (ទិន្នន័យចាស់) នៅតែកែឲ្យប្រសើរឡើងបាន
function checkStock(before) {
  for (const [id, a] of stockByFuel()) {
    const b = before.get(id) || { sold: 0, stock: a.stock + a.sold };
    if (a.stock < b.stock - 1e-6 && Math.round(a.stock * 100) < 0) throw E(409, `ស្តុកមិនគ្រប់គ្រាន់៖ ${a.name} (សល់ ${Math.round(b.stock * 100) / 100} លីត្រ)`);
    // ចំណុះ 0 = មិនកំណត់។ ពិនិត្យតែពេលស្តុកកើនឡើង ដូច្នេះការលក់/កែផ្សេងមិនត្រូវរារាំងដោយស្តុកលើសចំណុះស្រាប់
    if (a.capacity > 0 && a.stock > b.stock + 1e-6 && Math.round(a.stock * 100) > Math.round(a.capacity * 100))
      throw E(409, `លើសចំណុះធុង៖ ${a.name} (ចំណុះ ${Math.round(a.capacity * 100) / 100} លីត្រ ស្តុកនឹងក្លាយជា ${Math.round(a.stock * 100) / 100} លីត្រ)`);
  }
}

module.exports = { stockByFuel, checkStock };
