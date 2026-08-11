require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Destination = require('../models/Destination');
const User = require('../models/User');

const destinations = [
  // India
  { name: 'Mumbai', country: 'India', region: 'Maharashtra', latitude: 19.076, longitude: 72.8777, description: 'India\u2019s financial capital, coastal metropolis.' },
  { name: 'Goa', country: 'India', region: 'Goa', latitude: 15.2993, longitude: 74.124, description: 'Beach destination on the west coast.' },
  { name: 'Delhi', country: 'India', region: 'Delhi', latitude: 28.7041, longitude: 77.1025, description: 'National capital territory.' },
  { name: 'Jaipur', country: 'India', region: 'Rajasthan', latitude: 26.9124, longitude: 75.7873, description: 'The Pink City, gateway to Rajasthan.' },
  { name: 'Chennai', country: 'India', region: 'Tamil Nadu', latitude: 13.0827, longitude: 80.2707, description: 'Capital of Tamil Nadu, on the Bay of Bengal.' },
  { name: 'Bangalore', country: 'India', region: 'Karnataka', latitude: 12.9716, longitude: 77.5946, description: 'India\u2019s tech hub, on the Deccan Plateau.' },
  { name: 'Kochi', country: 'India', region: 'Kerala', latitude: 9.9312, longitude: 76.2673, description: 'Port city on Kerala\u2019s Malabar coast.' },
  { name: 'Thiruvananthapuram', country: 'India', region: 'Kerala', latitude: 8.5241, longitude: 76.9366, description: 'Capital of Kerala.' },
  { name: 'Srinagar', country: 'India', region: 'Jammu and Kashmir', latitude: 34.0837, longitude: 74.7973, description: 'Summer capital of Jammu & Kashmir, on Dal Lake.' },
  { name: 'Kolkata', country: 'India', region: 'West Bengal', latitude: 22.5726, longitude: 88.3639, description: 'Cultural capital on the Hooghly river.' },
  { name: 'Hyderabad', country: 'India', region: 'Telangana', latitude: 17.385, longitude: 78.4867, description: 'City of pearls and biryani.' },
  { name: 'Pune', country: 'India', region: 'Maharashtra', latitude: 18.5204, longitude: 73.8567, description: 'Educational and IT hub in Maharashtra.' },
  { name: 'Agra', country: 'India', region: 'Uttar Pradesh', latitude: 27.1767, longitude: 78.0081, description: 'Home to the Taj Mahal.' },
  { name: 'Varanasi', country: 'India', region: 'Uttar Pradesh', latitude: 25.3176, longitude: 82.9739, description: 'Ancient city on the banks of the Ganges.' },
  { name: 'Manali', country: 'India', region: 'Himachal Pradesh', latitude: 32.2432, longitude: 77.1892, description: 'Himalayan hill town.' },
  { name: 'Rishikesh', country: 'India', region: 'Uttarakhand', latitude: 30.0869, longitude: 78.2676, description: 'Yoga capital, gateway to the Himalayas.' },
  { name: 'Udaipur', country: 'India', region: 'Rajasthan', latitude: 24.5854, longitude: 73.7125, description: 'The City of Lakes.' },
  { name: 'Amritsar', country: 'India', region: 'Punjab', latitude: 31.634, longitude: 74.8723, description: 'Home to the Golden Temple.' },
  { name: 'Darjeeling', country: 'India', region: 'West Bengal', latitude: 27.041, longitude: 88.2663, description: 'Hill station famous for tea.' },
  { name: 'Leh', country: 'India', region: 'Ladakh', latitude: 34.1526, longitude: 77.5771, description: 'High-altitude desert town in Ladakh.' },

  // International
  { name: 'London', country: 'United Kingdom', region: 'England', latitude: 51.5072, longitude: -0.1276, description: 'Capital of the United Kingdom.' },
  { name: 'New York', country: 'United States', region: 'New York', latitude: 40.7128, longitude: -74.006, description: 'The largest city in the United States.' },
  { name: 'Paris', country: 'France', region: 'Ile-de-France', latitude: 48.8566, longitude: 2.3522, description: 'Capital of France.' },
  { name: 'Dubai', country: 'United Arab Emirates', region: 'Dubai', latitude: 25.2048, longitude: 55.2708, description: 'Major city in the UAE.' },
  { name: 'Bangkok', country: 'Thailand', region: 'Bangkok', latitude: 13.7563, longitude: 100.5018, description: 'Capital of Thailand.' },
  { name: 'Singapore', country: 'Singapore', region: 'Singapore', latitude: 1.3521, longitude: 103.8198, description: 'City-state in Southeast Asia.' },
  { name: 'Bali', country: 'Indonesia', region: 'Bali', latitude: -8.3405, longitude: 115.092, description: 'Indonesian island known for beaches and temples.' },
  { name: 'Kathmandu', country: 'Nepal', region: 'Bagmati', latitude: 27.7172, longitude: 85.324, description: 'Capital of Nepal, gateway to the Himalayas.' },
  { name: 'Colombo', country: 'Sri Lanka', region: 'Western Province', latitude: 6.9271, longitude: 79.8612, description: 'Commercial capital of Sri Lanka.' },
  { name: 'Sydney', country: 'Australia', region: 'New South Wales', latitude: -33.8688, longitude: 151.2093, description: 'Largest city in Australia.' },
];

async function seed() {
  await connectDB();

  for (const d of destinations) {
    await Destination.findOneAndUpdate({ name: d.name }, d, { upsert: true, new: true });
  }
  console.log(`[seed] Upserted ${destinations.length} destinations.`);

  const adminEmail = 'admin@tourguard.local';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    await User.create({
      name: 'TourGuard Admin',
      email: adminEmail,
      password: 'ChangeMe123!',
      role: 'admin',
    });
    console.log(`[seed] Created admin user: ${adminEmail} / ChangeMe123! (change this immediately)`);
  } else {
    console.log('[seed] Admin user already exists.');
  }

  await mongoose.connection.close();
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
