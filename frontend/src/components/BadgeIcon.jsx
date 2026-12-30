import React, { useEffect, useState } from 'react';
import { getBadgeIcon } from '../utils/productBadges';

/**
 * Renders an uploaded badge icon image when present, falling back to the
 * built-in icon if none is set or if the image fails to load.
 */
const BadgeIcon = ({ icon, iconImage, size = 20, alt = '', imgClassName = 'w-full h-full object-contain p-2' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [iconImage]);

  if (iconImage && !failed) {
    return (
      <img
        src={iconImage}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    );
  }

  const Icon = getBadgeIcon(icon);
  return <Icon size={size} />;
};

export default BadgeIcon;
