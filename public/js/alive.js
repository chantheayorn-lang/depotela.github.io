// ប្រាប់ server ថាទំព័រនៅបើក (មើល src/auto-exit.js)
(() => {
  const connect = () => new EventSource('api/alive');
  // ផ្ទាំង (tab) តែមួយភ្ជាប់ម្តង ព្រោះ browser កំណត់ចំនួនការតភ្ជាប់; ពេលវាបិទ ផ្ទាំងបន្ទាប់ទទួលបន្ត
  if (navigator.locks) navigator.locks.request('depot-alive', () => new Promise(connect));
  else connect();
})();
