// Best-effort demo data for C (run-13), whose setup creates only the first admin: one hotel with
// one room through the product's own admin API, so Lighthouse can open a hotel page.
// usage: node seed-c3.mjs <api origin> <admin e-mail> <admin password>
const [api, email, password] = process.argv.slice(2);
const call = async (path, body, token) => {
  const res = await fetch(api + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} ${res.status} ${text.slice(0, 300)}`);
  return JSON.parse(text);
};
try {
  const { accessToken } = await call('/auth/sign-in', { email, password });
  const hotel = await call('/admin/hotels', { name: 'YourChoice Київ Центр', city: 'Київ', country: 'Україна', stars: 4,
    description: 'Готель у центрі Києва.', amenities: ['wifi', 'breakfast'], timeZone: 'Europe/Kyiv', checkInTime: '14:00',
    mapLink: 'https://www.google.com/maps/@50.4501,30.5234,15z', receptionistIds: [], photoIds: [] }, accessToken);
  await call(`/admin/hotels/${hotel.id}/rooms`, { name: 'Стандарт 101', category: 'DOUBLE', roomsCount: 3, capacity: 2, area: 20,
    features: [], description: 'Двомісний номер.', pricePerNight: 2200, photoIds: [] }, accessToken);
  console.log('seeded hotel', hotel.id);
} catch (error) { console.log('seed failed:', error.message); }
