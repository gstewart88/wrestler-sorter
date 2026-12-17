// src/hooks/useWrestlers.js

import { useState, useEffect } from 'react';
import { IMAGES_CDN, IMAGE_VERSION } from '../config';

export default function useWrestlers() {
  const [wrestlers, setWrestlers] = useState([]);
  const [companies, setCompanies] = useState([]);

  useEffect(() => {
    const parts = [
      'aew',
      'other',
      'marigold',
      'njpw',
      'nxt',
      'raw',
      'smackdown',
      'stardom',
      'tjpw',
      'tna'
      // 'cmll'
    ];

    Promise.all(
      parts.map(key =>
        fetch(`${process.env.PUBLIC_URL}/${key}.json`)
          .then(res => {
            if (!res.ok) {
              throw new Error(`Failed to load ${key}.json`);
            }
            return res.json();
          })
      )
    )
      .then(arrays => {
        // flatten all arrays into one
        const allRaw = arrays.flat();

        // rewrite imageURL to point at our CDN using the uniform filename in JSON
        const all = allRaw.map(w => ({
          ...w,
          imageURL: `${IMAGES_CDN}/thumbs/${w.imageURL}?v=${IMAGE_VERSION}`
        }));
          const ids = all.map(w => (w.id ?? w.name) + '');
          const dup = ids.find((id, i) => ids.indexOf(id) !== i);
          if (dup) {
          console.warn('useWrestlers: duplicate wrestler id detected:', dup, ids.filter((id, i) => ids.indexOf(id) !== i));
          }
        setWrestlers(all);

        // extract unique, non-empty company names
        const uniqueCompanies = [
          ...new Set(all.map(w => w.company).filter(Boolean))
        ];
        setCompanies(uniqueCompanies);
      })
      .catch(err => {
        console.error('Error loading wrestler data:', err);
      });
  }, []);

  return { wrestlers, companies };
}
