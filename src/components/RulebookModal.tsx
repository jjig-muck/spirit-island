import React from 'react';

interface RulebookModalProps {
  onClose: () => void;
}

export const RulebookModal: React.FC<RulebookModalProps> = ({ onClose }) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(2, 6, 23, 0.82)',
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '760px',
          width: '100%',
          maxHeight: '88vh',
          overflowY: 'auto',
          background: '#0f172a',
          border: '1px solid rgba(148,163,184,0.3)',
          borderRadius: '16px',
          padding: '20px 24px',
          color: '#e2e8f0',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '20px', color: '#fde047' }}>
            📖 정령섬 + 가지와 발톱 실전 핵심 요약서
          </h2>
          <button
            onClick={onClose}
            style={{
              background: '#334155',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '6px 12px',
              fontWeight: 700,
            }}
          >
            닫기 ✕
          </button>
        </div>

        <Section title="1. 한 턴의 흐름 (이 순서대로만 진행하면 됩니다!)">
          <ol style={{ margin: 0, paddingLeft: '20px', lineHeight: 1.7 }}>
            <li><strong>정령 단계</strong>: ① 성장(Growth) 1개 선택 → ② 에너지 받기 → ③ 카드 고르고 비용 내기</li>
            <li><strong>빠른 능력 (🕊️)</strong>: 침략자보다 먼저 터집니다! (방어·밀어내기·건설 저지)</li>
            <li><strong>침략자 단계</strong>: 황폐한 섬 효과 → <strong>사건 카드(가지와 발톱)</strong> → 공포 카드 → <strong>약탈 → 건설 → 탐험</strong> → 카드 밀기</li>
            <li><strong>느린 능력 (🐢)</strong>: 침략자가 다 움직인 뒤 뒤처리를 합니다.</li>
            <li><strong>시간 흐름</strong>: 쌓인 피해·방어 초기화, 쓴 카드는 버린 더미로 이동.</li>
          </ol>
        </Section>

        <Section title="2. 침략자 행동 3단계 (정령섬의 심장)">
          <ul style={{ margin: 0, paddingLeft: '20px', lineHeight: 1.7 }}>
            <li><strong>🔥 약탈 (Ravage)</strong>: 탐험가(1) + 마을(2) + 도시(3)의 합계만큼 땅과 다한을 동시에 때립니다. 방어(🛡️)만큼 피해를 깎은 뒤, <strong>남은 피해가 2 이상이면 황폐(☢️) 1개 추가 + 현신 1개 파괴</strong>! 이미 황폐가 있던 곳에 또 황폐가 놓이면 인접 구역으로 <strong>황폐 연쇄</strong>가 번집니다. 그 후 살아남은 다한은 <strong>1명당 피해 2로 반격</strong>합니다!</li>
            <li><strong>🔨 건설 (Build)</strong>: 침략자가 1명이라도 있으면 건물을 짓습니다. (도시보다 마을이 많으면 도시, 아니면 마을)</li>
            <li><strong>🧭 탐험 (Explore)</strong>: 새로 뽑은 지형 구역 중 <strong>해안가(1·2·3번)</strong>이거나 <strong>건물(마을/도시)이 있거나 인접</strong>해 있으면 탐험가 1명이 들어옵니다.</li>
          </ul>
        </Section>

        <Section title="3. [가지와 발톱] 확장 4종 토큰 & 사건 덱">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
            <TokenBox icon="🐾" name="야수 (Beasts)" desc="자체 방어 효과는 없지만, 사건 카드나 사나운 송곳니 등의 능력에 반응해 침략자를 공격하고 공포를 줍니다." />
            <TokenBox icon="🌿" name="덤불 (Wilds)" desc="그 구역에 탐험(Explore)이 일어날 때, 탐험가 배치 대신 덤불 토큰 1개를 제거해 막아냅니다." />
            <TokenBox icon="🦠" name="질병 (Disease)" desc="그 구역에 건설(Build)이 일어날 때, 건물 건설 대신 질병 토큰 1개를 제거해 막아냅니다." />
            <TokenBox icon="⚔️" name="투쟁 (Strife)" desc="약탈(Ravage) 때 침략자 1체의 공격력을 0으로 무효화하고 제거됩니다." />
          </div>
          <p style={{ fontSize: '12.5px', color: '#fed7aa', marginTop: '8px' }}>
            ※ <strong>사건 덱 규칙</strong>: 1턴 첫 침략자 단계에서는 사건 카드를 해결하지 않고 버리며(공식 룰), 2턴부터 매 턴 약탈 직전에 사건 카드 1장을 뽑아 해결합니다.
          </p>
        </Section>

        <Section title="4. 승리 조건 & 패배 조건">
          <ul style={{ margin: 0, paddingLeft: '20px', lineHeight: 1.7 }}>
            <li><strong>공포 레벨 1</strong>: 섬의 모든 침략자(탐험가·마을·도시) 제거 시 승리</li>
            <li><strong>공포 레벨 2</strong> (공포 카드 3장 획득 시): 모든 마을·도시만 제거하면 승리!</li>
            <li><strong>공포 레벨 3</strong> (공포 카드 6장 획득 시): 모든 도시만 제거하면 승리!</li>
            <li><strong>공포 승리</strong>: 공포 덱(9장)을 전부 비우면 즉시 승리!</li>
            <li><strong>패배 조건</strong>: 황폐한 섬 상태에서 황폐 풀 고갈 / 현신 전멸 / 침략자 덱 고갈</li>
          </ul>
        </Section>
      </div>
    </div>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div style={{ marginBottom: '16px', padding: '12px', borderRadius: '10px', background: 'rgba(30,41,59,0.65)' }}>
    <h3 style={{ margin: '0 0 8px', fontSize: '15px', color: '#7dd3fc' }}>{title}</h3>
    <div style={{ fontSize: '13px' }}>{children}</div>
  </div>
);

const TokenBox: React.FC<{ icon: string; name: string; desc: string }> = ({ icon, name, desc }) => (
  <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(15,23,42,0.7)', border: '1px solid rgba(148,163,184,0.2)' }}>
    <div style={{ fontWeight: 700, color: '#fde047', marginBottom: '2px' }}>
      {icon} {name}
    </div>
    <div style={{ fontSize: '12px', color: '#cbd5e1' }}>{desc}</div>
  </div>
);
