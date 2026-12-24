
import { Routes, Route } from 'react-router-dom';

import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Diseases from './pages/Diseases.jsx';
import Community from './pages/Community.jsx';
import AskExpert from './pages/AskExpert.jsx';
import AIDetection from './pages/AIDetection.jsx';
import Marketplace from './pages/Marketplace.jsx';
import Weather from './pages/Weather.jsx';
import Profile from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';

const farmer = ['farmer'];
const farmerAndAgronomist = ['farmer', 'agronomist'];
const agronomist = ['agronomist'];
const business = ['business'];
const everyone = ['farmer', 'agronomist', 'business'];

export default function App() {
  return (
    <>
      <Navbar />

      <main>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Home />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ai-detection"
            element={
              <ProtectedRoute roles={everyone}>
                <AIDetection />
              </ProtectedRoute>
            }
          />

          <Route
            path="/weather"
            element={
              <ProtectedRoute roles={everyone}>
                <Weather />
              </ProtectedRoute>
            }
          />

          <Route
            path="/diseases"
            element={
              <ProtectedRoute roles={everyone}>
                <Diseases />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ask-expert"
            element={
              <ProtectedRoute roles={everyone}>
                <AskExpert />
              </ProtectedRoute>
            }
          />

          <Route
            path="/community"
            element={
              <ProtectedRoute roles={everyone}>
                <Community />
              </ProtectedRoute>
            }
          />

          <Route
            path="/marketplace"
            element={
              <ProtectedRoute roles={everyone}>
                <Marketplace />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <Admin />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="*"
            element={
              <div className="container">
                <h1>Page not found</h1>
              </div>
            }
          />
        </Routes>
      </main>

      <Footer />
    </>
  );
}
