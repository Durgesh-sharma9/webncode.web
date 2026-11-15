import React from 'react'

interface CompanySealStampProps {
  className?: string
  size?: number
  tilt?: number
  opacity?: number
}

export const CompanySealStamp: React.FC<CompanySealStampProps> = ({
  className = '',
  size = 130,
  tilt = -8,
  opacity = 0.92
}) => {
  return (
    <div
      className={`inline-block select-none pointer-events-none relative ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        transform: `rotate(${tilt}deg)`,
        opacity,
        mixBlendMode: 'multiply'
      }}
    >
      <img
        src="/intern-assets/webncode_seal_stamp.png?v=2026"
        alt="Web n Code Technologies Official Seal Stamp"
        className="w-full h-full object-contain block select-none"
        style={{
          filter: 'drop-shadow(0 1px 2px rgba(11, 60, 155, 0.12))'
        }}
      />
    </div>
  )
}

export default CompanySealStamp
