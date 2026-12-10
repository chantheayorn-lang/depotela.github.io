'use strict';
// បុគ្គលិកលក់ បន្ថែម កែ ឬលុបបានតែការលក់ថ្ងៃនេះ។ លក់រាយតម្លៃតាមការកំណត់; លក់ដុំមិនលើសតម្លៃដែលម្ចាស់កំណត់
const { E, localDate } = require('./util');
const { stmts } = require('./tables');

const SELLER = 'បុគ្គលិកលក់';

// old / row = ការលក់ក្នុង Database មុន និងក្រោយ (undefined = មិនមាន)
function checkSellerSale(user, old, row) {
  if (user.role !== SELLER) return;
  const today = localDate(); // ម៉ោងរបស់កុំព្យូទ័រដែលដំណើរការ server
  if ((old && old.sale_date !== today) || (row && row.sale_date !== today)) throw E(403, 'បុគ្គលិកលក់ បន្ថែម កែ ឬលុបបានតែការលក់ថ្ងៃនេះ');
  if (!row) return;
  // កែការលក់ដែលកត់មុនម្ចាស់ប្តូរតម្លៃ នៅតែរក្សាតម្លៃចាស់បាន
  if (old && old.fuel_id === row.fuel_id && old.unit_price === row.unit_price) return;
  const price = stmts.fuels.get.get(row.fuel_id).price;
  // លក់រាយ៖ តម្លៃតាមការកំណត់ប៉ុណ្ណោះ (ទំព័រចាក់សោប្រអប់តម្លៃ server ក៏ត្រូវការពារដែរ)
  if (row.sale_type === 'រាយ' && row.unit_price !== price) throw E(403, 'លក់រាយ៖ តម្លៃត្រូវតាមការកំណត់ (' + price + '៛) កែមិនបាន');
  // លក់ដុំ៖ បញ្ចុះតម្លៃបាន តែមិនលើសតម្លៃម្ចាស់ ហើយមិនឲ្យទេមិនបាន (0)
  if (!(row.unit_price > 0 && row.unit_price <= price)) throw E(403, 'តម្លៃលក់ត្រូវធំជាង 0 ហើយមិនលើសតម្លៃដែលម្ចាស់កំណត់');
}

module.exports = { checkSellerSale };
