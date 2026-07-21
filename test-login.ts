import { generateToken } from './server/security';
const token = generateToken({ username: 'admin', role: 'admin', name: 'admin' });
console.log('Token:', token);
fetch('http://127.0.0.1:3000/api/settings', {
  headers: {
    'Authorization': 'Bearer ' + token
  }
}).then(res => res.text()).then(text => console.log('Settings:', text)).catch(console.error);
