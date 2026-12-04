// Demo data for C (run-13), whose setup creates only the first admin: four hotels
// with photos and rooms, made through the product's own admin API (the other products seed the same
// kind of data with their own demo scripts). The photos are the sample cards of the product's frontend.
// usage: node seed-factory-demo.mjs <api origin> <admin e-mail> <admin password> <samples dir>
import { readFile } from 'node:fs/promises';
const [api, email, password, samples] = process.argv.slice(2);
const req = async (path, init, token) => {
  const res = await fetch(api + path, { ...init, headers: { ...(init.headers ?? {}), ...(token ? { authorization: `Bearer ${token}` } : {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
};
const post = (path, body, token) => req(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, token);
const cards = await Promise.all([1, 2, 3, 4].map((n) => readFile(`${samples}/card-${n}.webp`)));
const hotels = [
  { name: 'YourChoice Київ Центр', city: 'Київ', stars: 4, lat: 50.4501, lng: 30.5234, cards: [1, 2, 3], amenities: ['wifi', 'breakfast', 'restaurant', 'gym'],
    description: 'Готель у центрі Києва, за кілька хвилин пішки від Хрещатику. Тихі номери, сніданок і ресторан на першому поверсі.' },
  { name: 'YourChoice Львів Старе місто', city: 'Львів', stars: 4, lat: 49.8419, lng: 24.0315, cards: [2, 1, 4], amenities: ['wifi', 'breakfast', 'pets'],
    description: 'Камерний готель у старому місті, поруч із площею Ринок. Можна з тваринами.' },
  { name: 'YourChoice Одеса Біля моря', city: 'Одеса', stars: 3, lat: 46.4825, lng: 30.7233, cards: [3, 4, 1], amenities: ['wifi', 'parking', 'pool', 'transfer'],
    description: 'Готель біля моря з басейном, парковкою і трансфером.' },
  { name: 'YourChoice Карпати', city: 'Яремче', stars: 5, lat: 48.4583, lng: 24.5563, cards: [4, 3, 2], amenities: ['wifi', 'breakfast', 'spa', 'parking', 'restaurant'],
    description: 'Дерев’яний готель серед смерекового лісу. Спа з чаном, сніданки з місцевих продуктів.' },
];
const rooms = [
  { name: 'Стандарт', category: 'DOUBLE', roomsCount: 6, capacity: 2, area: 20, features: ['wifi', 'tv'], description: 'Двомісний номер з одним ліжком.', price: 2200 },
  { name: 'Одномісний', category: 'SINGLE', roomsCount: 4, capacity: 1, area: 14, features: ['wifi'], description: 'Невеликий номер для одного гостя.', price: 1600 },
  { name: 'Люкс', category: 'SUITE', roomsCount: 2, capacity: 4, area: 42, features: ['wifi', 'tv', 'balcony', 'minibar'], description: 'Номер із вітальнею та балконом.', price: 4800 },
];
try {
  const { accessToken } = await post('/auth/sign-in', { email, password });
  const upload = async (n) => (await req('/admin/photos', { method: 'POST', headers: { 'content-type': 'image/webp' }, body: cards[n - 1] }, accessToken)).id;
  for (const [i, h] of hotels.entries()) {
    const photoIds = [];
    for (const n of h.cards) photoIds.push(await upload(n));
    const hotel = await post('/admin/hotels', { name: h.name, city: h.city, country: 'Україна', stars: h.stars, description: h.description,
      amenities: h.amenities, timeZone: 'Europe/Kyiv', checkInTime: '14:00', mapLink: `https://www.google.com/maps/@${h.lat},${h.lng},15z`,
      receptionistIds: [], photoIds }, accessToken);
    for (const [j, r] of rooms.entries()) {
      const roomPhotos = [await upload(((i + j + 1) % 4) + 1)];
      await post(`/admin/hotels/${hotel.id}/rooms`, { name: r.name, category: r.category, roomsCount: r.roomsCount, capacity: r.capacity, area: r.area,
        features: r.features, description: r.description, pricePerNight: r.price + i * 300, photoIds: roomPhotos }, accessToken);
    }
    console.log('seeded hotel', hotel.id, h.name);
  }
} catch (error) { console.log('seed failed:', error.message); }
