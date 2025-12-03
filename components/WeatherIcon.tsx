import React from 'react';
import { 
  Sun, 
  CloudSun, 
  Cloud, 
  CloudFog, 
  CloudDrizzle, 
  CloudRain, 
  CloudSnow, 
  CloudLightning, 
  CloudHail
} from 'lucide-react';

interface WeatherIconProps {
  code: number;
  className?: string;
}

export const WeatherIcon: React.FC<WeatherIconProps> = ({ code, className }) => {
  // WMO Weather interpretation codes (WW)
  // https://open-meteo.com/en/docs
  
  const getIcon = () => {
    switch (true) {
      case code === 0:
        return <Sun className={className} />;
      case code >= 1 && code <= 3:
        return <CloudSun className={className} />;
      case code >= 45 && code <= 48:
        return <CloudFog className={className} />;
      case code >= 51 && code <= 57:
        return <CloudDrizzle className={className} />;
      case code >= 61 && code <= 67:
        return <CloudRain className={className} />;
      case code >= 71 && code <= 77:
        return <CloudSnow className={className} />;
      case code >= 80 && code <= 82:
        return <CloudRain className={className} />; // Rain showers
      case code >= 85 && code <= 86:
        return <CloudSnow className={className} />; // Snow showers
      case code >= 95 && code <= 99:
        return <CloudLightning className={className} />;
      default:
        return <Cloud className={className} />;
    }
  };

  return getIcon();
};
