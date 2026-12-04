// Sample data used while VITE_USE_MOCK=true (no backend needed).
export const diseases = [
  { id: 1, name: 'Rice Blast', crop: 'Rice', symptoms: 'Diamond-shaped spots with gray centers on leaves.', treatment: 'Use resistant varieties, avoid too much nitrogen fertilizer, and apply a recommended fungicide.' },
  { id: 2, name: 'Tomato Late Blight', crop: 'Tomato', symptoms: 'Dark, water-soaked patches on leaves and fruit.', treatment: 'Remove infected plants and apply a recommended fungicide. Avoid overhead watering.' },
  { id: 3, name: 'Potato Early Blight', crop: 'Potato', symptoms: 'Ring-shaped brown spots on older leaves.', treatment: 'Rotate crops, remove infected leaves and apply a recommended fungicide.' },
  { id: 4, name: 'Wheat Rust', crop: 'Wheat', symptoms: 'Orange-brown pustules on leaves and stems.', treatment: 'Plant resistant varieties and apply a recommended fungicide early.' },
  { id: 5, name: 'Powdery Mildew', crop: 'Many crops', symptoms: 'White powder-like coating on leaves.', treatment: 'Improve air flow between plants and apply sulfur-based or recommended fungicide.' },
  { id: 6, name: 'Leaf Curl', crop: 'Chili', symptoms: 'Curled, thickened and yellowing leaves.', treatment: 'Control whiteflies, remove infected plants and use clean seedlings.' },
];

export let posts = [
  { id: 1, title: 'Yellow leaves on my paddy', body: 'What could cause this, and what should I do first?', author: 'Farmer A', district: 'Cumilla', comments: [{ id: 1, author: 'Farmer B', text: 'Check for nitrogen shortage and water level.' }] },
  { id: 2, title: 'Best time to sow winter vegetables', body: 'Sharing what worked in my area this season.', author: 'Farmer C', district: 'Rajshahi', comments: [] },
  { id: 3, title: 'Low-cost way to store harvested rice', body: 'Looking for simple storage ideas.', author: 'Farmer D', district: 'Khulna', comments: [] },
];

export let questions = [
  { id: 1, question: 'My tomato leaves are curling. What should I do?', answer: 'Check for whiteflies and remove badly affected plants. Keep the field weed-free.', status: 'answered', agronomist: 'Agronomist 1' },
  { id: 2, question: 'Which fertilizer is best for potato in sandy soil?', answer: '', status: 'pending', agronomist: '' },
];

export let products = [
  { id: 1, type: 'crop', title: 'Aman rice', quantity: '40 kg', district: 'Cumilla', price: 1800 },
  { id: 2, type: 'crop', title: 'Fresh tomatoes', quantity: '25 kg', district: 'Bogura', price: 900 },
  { id: 3, type: 'crop', title: 'Potatoes', quantity: '50 kg', district: 'Munshiganj', price: 1100 },
  { id: 4, type: 'equipment', title: 'Hand sprayer', quantity: '1 piece', district: 'Dhaka', price: 1500 },
  { id: 5, type: 'equipment', title: 'Power tiller', quantity: '1 piece', district: 'Rangpur', price: 85000 },
  { id: 6, type: 'equipment', title: 'Irrigation pump', quantity: '1 piece', district: 'Jashore', price: 12000 },
];

export const districts = ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Sylhet', 'Barishal', 'Rangpur', 'Mymensingh'];

export const makeWeather = (district) => ({
  district,
  temp: 28,
  condition: 'Cloudy with rain',
  alert: 'Heavy rain expected – protect harvested crops',
  forecast: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5'].map((day, i) => ({ day, temp: 27 + (i % 3), condition: i < 2 ? 'Heavy rain' : 'Partly cloudy' })),
});
