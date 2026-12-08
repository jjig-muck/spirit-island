import React from 'react';

interface IconTokenRule {
  keyword: string;
  icon: string;
  alt: string;
}

// 한국어 카드 효과 본문 속 핵심 게임 용어 옆에 공식 보드게임 아이콘을 인라인으로 삽입
const KEYWORD_ICONS: IconTokenRule[] = [
  { keyword: '탐험가', icon: './assets/icons/explorer.png', alt: '탐험가' },
  { keyword: '마을', icon: './assets/icons/town.png', alt: '마을' },
  { keyword: '도시', icon: './assets/icons/city.png', alt: '도시' },
  { keyword: '다한', icon: './assets/icons/dahan.png', alt: '다한' },
  { keyword: '황폐', icon: './assets/icons/blight.png', alt: '황폐' },
  { keyword: '공포', icon: './assets/icons/fear.png', alt: '공포' },
  { keyword: '야수', icon: './assets/icons/beasts.png', alt: '야수' },
  { keyword: '덤불', icon: './assets/icons/wilds.png', alt: '덤불' },
  { keyword: '질병', icon: './assets/icons/disease.png', alt: '질병' },
  { keyword: '투쟁', icon: './assets/icons/strife.png', alt: '투쟁' },
  { keyword: '성지', icon: './assets/icons/sacred_site.png', alt: '성지' },
  { keyword: '태양', icon: './assets/icons/sun.png', alt: '태양' },
  { keyword: '달', icon: './assets/icons/moon.png', alt: '달' },
  { keyword: '바람', icon: './assets/icons/air.png', alt: '바람' },
  { keyword: '대지', icon: './assets/icons/earth.png', alt: '대지' },
  { keyword: '식물', icon: './assets/icons/plant.png', alt: '식물' },
  { keyword: '동물', icon: './assets/icons/animal.png', alt: '동물' },
];

const TOKEN_REGEX = new RegExp(
  `(${KEYWORD_ICONS.map((k) => k.keyword).join('|')})`,
  'g'
);

const ICON_BY_KEYWORD = Object.fromEntries(
  KEYWORD_ICONS.map((k) => [k.keyword, k])
) as Record<string, IconTokenRule>;

export const CardLocalizedText: React.FC<{ text: string }> = ({ text }) => {
  const parts = text.split(TOKEN_REGEX);
  return (
    <>
      {parts.map((part, idx) => {
        const rule = ICON_BY_KEYWORD[part];
        if (!rule) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        return (
          <span key={idx} className="inline-token-wrap">
            <span>{part}</span>
            <img
              src={rule.icon}
              alt={rule.alt}
              className="card-inline-icon"
            />
          </span>
        );
      })}
    </>
  );
};
