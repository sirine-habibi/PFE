import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../App.css';
import logoImg from '../img/Logo1.png';

function Home() {
  const [animating, setAnimating] = useState(false);
  const navigate = useNavigate();

  const handleArrowClick = () => {
    setAnimating(true);
    setTimeout(() => {
      navigate('/login');
    }, 800);
  };

  return (
    <div className={`App unified-background ${animating ? 'curtain-up' : ''}`}>
      <nav className="navbar transparent-nav">
        <div className="logo-container">
          <img src={logoImg} alt="SmartClass Logo" className="navbar-logo" />
        </div>
      </nav>

      <header className="hero-content centered-hero">
        <div className="hero-text-box">
          <h1 className="white-title">Optimisez l'attention en classe</h1>
          <p className="light-p">
            Une solution intelligente pour analyser
            le comportement des étudiants et l'environnement des salles.
          </p>
        </div>
      </header>

      <div className="arrow-container" onClick={handleArrowClick}>
        <div className={`scroll-arrow ${animating ? 'arrow-clicked' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
        
      </div>
    </div>
  );
}

export default Home;