'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'framer-motion'
import {
  Sun, Moon, Play, RotateCcw, ArrowRight, Loader2, ChevronRight, RefreshCw,
  Zap, BookOpen, Search,
} from 'lucide-react'
import { cn, DEMO_SCHEMAS } from '@/lib/utils'
import { analyzeInstant, guidedDesign } from '@/lib/api'
import type { AnalysisResult, AnalysisStep, GuidedDesignResult } from '@/lib/types'
import AnalysisStepsComponent from '@/components/analysis-steps'
import ResultsDashboard from '@/components/results-dashboard'
import GuidedDesignWizard, { type UserPersona } from '@/components/guided-design-wizard'
import ScratchBuilder from '@/components/scratch-builder'
import DBMSTheory from '@/components/dbms-theory'

// ─── Types ───────────────────────────────────────────────────────────────────
type AppMode = 'landing' | 'design' | 'analyze' | 'theory'

const ANALYSIS_STEPS: AnalysisStep[] = [
  { id: 'parse',       label: 'Parse Schema',       status: 'pending' },
  { id: 'fds',         label: 'Detect FDs',          status: 'pending' },
  { id: 'nf',          label: 'Check Normal Forms',  status: 'pending' },
  { id: 'decompose',   label: 'Decompose Tables',    status: 'pending' },
  { id: 'concurrency', label: 'Analyze Concurrency', status: 'pending' },
  { id: 'migration',   label: 'Generate Migration',  status: 'pending' },
]

const DESIGN_EXAMPLES = [
  { label: '✈️ Flight Booking',  prompt: 'Flight booking platform with seat selection and payments' },
  { label: '🛒 E-Commerce',      prompt: 'Multi-vendor marketplace with inventory and orders' },
  { label: '🍕 Food Delivery',   prompt: 'Food delivery app with real-time tracking and restaurants' },
  { label: '💼 Job Portal',      prompt: 'Job portal with applications, resumes, and recruiter tools' },
  { label: '🏥 Hospital',        prompt: 'Hospital management with patient records and billing' },
  { label: '🎓 EdTech',          prompt: 'Online learning platform with courses, progress, and certs' },
  { label: '🏦 Banking',         prompt: 'Digital banking with accounts, transfers, and ledger' },
  { label: '🏠 Real Estate',     prompt: 'Property rental platform with bookings and host management' },
]

// ─── Ambient particles (kept lean for performance) ────────────────────────────
const PARTICLES = [
  { x: 12,  y: 18,  s: 2.5, c: 'rgba(139,92,246,0.55)' },
  { x: 82,  y: 12,  s: 2,   c: 'rgba(34,211,238,0.50)' },
  { x: 65,  y: 75,  s: 3,   c: 'rgba(139,92,246,0.40)' },
  { x: 24,  y: 60,  s: 2,   c: 'rgba(34,211,238,0.55)' },
  { x: 90,  y: 44,  s: 2.5, c: 'rgba(249,115,22,0.40)' },
  { x: 48,  y: 28,  s: 2,   c: 'rgba(139,92,246,0.45)' },
]

// ─── Space Background ─────────────────────────────────────────────────────────
function SpaceBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden>
      {/* Perspective floor grid */}
      <div className="absolute bottom-0 left-0 right-0" style={{ height: '52%' }}>
        <div
          className="grid-floor grid-march absolute inset-0"
          style={{ opacity: 0.9 }}
        />
        {/* Horizon line */}
        <div className="absolute top-0 left-0 right-0 h-px"
          style={{
            background: 'linear-gradient(90deg, transparent 0%, rgba(200,169,110,0.7) 25%, rgba(90,128,144,0.8) 55%, rgba(200,169,110,0.7) 80%, transparent 100%)',
            filter: 'blur(1.5px)',
            boxShadow: '0 0 16px rgba(200,169,110,0.35), 0 0 32px rgba(90,128,144,0.2)',
          }}
        />
        {/* Fade to bg at bottom */}
        <div className="absolute inset-0"
          style={{ background: 'linear-gradient(to top, var(--canvas) 0%, transparent 55%)' }}
        />
      </div>

      {/* Volumetric color blobs — CSS-only for GPU perf */}
      <div className="absolute rounded-full blur-[140px] float-0"
        style={{ width: '50rem', height: '50rem', top: '-8%', left: '-5%', background: 'var(--acc-a)', opacity: 0.08, willChange: 'transform' }} />
      <div className="absolute rounded-full blur-[120px] float-1"
        style={{ width: '40rem', height: '40rem', top: '15%', right: '-5%', background: 'var(--acc-b)', opacity: 0.06, willChange: 'transform' }} />
      <div className="absolute rounded-full blur-[100px] float-2"
        style={{ width: '34rem', height: '34rem', bottom: '5%', left: '38%', background: 'var(--acc-c)', opacity: 0.04, willChange: 'transform' }} />

      {/* Floating particles */}
      {PARTICLES.map((p, i) => (
        <div
          key={i}
          className={`absolute rounded-full particle particle-${i % 6}`}
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.s,
            height: p.s,
            background: p.c,
            boxShadow: `0 0 ${p.s * 3}px ${p.c}`,
          }}
        />
      ))}

      {/* Floating geometric decorations */}
      <motion.div
        className="absolute border opacity-[0.15] dark:opacity-[0.22]"
        style={{ width: 52, height: 52, top: '12%', right: '14%', borderColor: 'rgba(200,169,110,0.3)', borderRadius: 6 }}
        initial={{ rotate: 15 }}
        animate={{ rotate: [15, 25, 15], y: [0, -12, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute opacity-[0.18] dark:opacity-[0.25]"
        style={{
          width: 28, height: 28, top: '42%', left: '6%',
          background: 'var(--acc-c)',
          clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
        }}
        animate={{ rotate: [0, 12, 0], y: [0, -10, 0] }}
        transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut', delay: 2.5 }}
      />
      <motion.div
        className="absolute border-2 rounded-full opacity-[0.14] dark:opacity-[0.2]"
        style={{ width: 40, height: 40, bottom: '22%', left: '15%', borderColor: 'rgba(90,128,144,0.3)' }}
        animate={{ scale: [1, 1.2, 1], rotate: [0, 20, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
      />
      <motion.div
        className="absolute opacity-[0.2]"
        style={{
          width: 18, height: 18, top: '28%', left: '25%',
          background: 'var(--acc-a)',
          clipPath: 'polygon(50% 0%,100% 50%,50% 100%,0% 50%)',
        }}
        animate={{ rotate: [45, 65, 45], y: [0, -8, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut', delay: 4 }}
      />
      <motion.div
        className="absolute border opacity-[0.14] dark:opacity-[0.2]"
        style={{ width: 60, height: 60, bottom: '30%', right: '10%', borderColor: 'rgba(160,112,96,0.25)', borderRadius: 4 }}
        initial={{ rotate: 22 }}
        animate={{ rotate: [22, 35, 22], y: [0, -14, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
      />

      {/* Thin vertical accent line */}
      <div
        className="absolute top-0 w-px opacity-[0.12] dark:opacity-[0.18]"
        style={{ left: '33%', height: '40%', background: 'linear-gradient(to bottom, transparent, var(--acc-a), transparent)' }}
      />
      <div
        className="absolute top-0 w-px opacity-[0.08] dark:opacity-[0.13]"
        style={{ left: '67%', height: '35%', background: 'linear-gradient(to bottom, transparent, var(--acc-b), transparent)' }}
      />
    </div>
  )
}

// ─── Schema Constellation — hero 3D visualization ────────────────────────────
const CONSTELLATION_TABLES = [
  {
    name: 'users',
    accent: '#c8a96e',
    glow: 'rgba(200,169,110,0.30)',
    cols: [
      { name: 'id',         type: 'uuid',      badge: 'PK' },
      { name: 'email',      type: 'varchar',   badge: ''   },
      { name: 'name',       type: 'varchar',   badge: ''   },
      { name: 'created_at', type: 'timestamp', badge: ''   },
    ],
    // position offsets from container center
    x: -135, y: -65, z: 90,
    floatDelay: 0,
  },
  {
    name: 'orders',
    accent: '#5a8090',
    glow: 'rgba(90,128,144,0.28)',
    cols: [
      { name: 'id',         type: 'uuid',    badge: 'PK' },
      { name: 'user_id',    type: 'uuid',    badge: 'FK' },
      { name: 'total',      type: 'decimal', badge: ''   },
      { name: 'status',     type: 'varchar', badge: ''   },
    ],
    x: 115, y: -35, z: 50,
    floatDelay: 1.2,
  },
  {
    name: 'products',
    accent: '#a07060',
    glow: 'rgba(160,112,96,0.28)',
    cols: [
      { name: 'id',          type: 'uuid',    badge: 'PK' },
      { name: 'category_id', type: 'uuid',    badge: 'FK' },
      { name: 'name',        type: 'varchar', badge: ''   },
      { name: 'price',       type: 'decimal', badge: ''   },
    ],
    x: -18, y: 88, z: 10,
    floatDelay: 2.4,
  },
  {
    name: 'categories',
    accent: '#7a8f6a',
    glow: 'rgba(122,143,106,0.26)',
    cols: [
      { name: 'id',        type: 'uuid',    badge: 'PK' },
      { name: 'name',      type: 'varchar', badge: ''   },
      { name: 'parent_id', type: 'uuid',    badge: 'FK' },
    ],
    x: -155, y: 60, z: -45,
    floatDelay: 3.6,
  },
  {
    name: 'reviews',
    accent: '#8a7060',
    glow: 'rgba(138,112,96,0.25)',
    cols: [
      { name: 'id',         type: 'uuid',    badge: 'PK' },
      { name: 'user_id',    type: 'uuid',    badge: 'FK' },
      { name: 'product_id', type: 'uuid',    badge: 'FK' },
      { name: 'rating',     type: 'int',     badge: ''   },
    ],
    x: 128, y: 80, z: -55,
    floatDelay: 1.8,
  },
]

// Precomputed 2D centers for FK beams (container 540×460, table card 170×145)
// center_x = 270 + table.x + 85,  center_y = 230 + table.y + 72
const TABLE_CENTERS: Record<string, [number, number]> = {
  users:      [270 - 135 + 85, 230 - 65 + 72],   // (220, 237)
  orders:     [270 + 115 + 85, 230 - 35 + 72],    // (470, 267) → clamp for view
  products:   [270 -  18 + 85, 230 + 88 + 72],    // (337, 390)
  categories: [270 - 155 + 85, 230 + 60 + 72],    // (200, 362)
  reviews:    [270 + 128 + 85, 230 + 80 + 72],    // (483, 382)
}

const FK_BEAMS = [
  { from: 'users',    to: 'orders',     color: '#c8a96e', label: 'user_id'     },
  { from: 'orders',   to: 'products',   color: '#5a8090', label: 'product_id'  },
  { from: 'products', to: 'categories', color: '#a07060', label: 'category_id' },
  { from: 'users',    to: 'reviews',    color: '#c8a96e', label: 'reviewer_id' },
]

function SchemaConstellation() {
  return (
    <div className="hidden lg:flex items-center justify-center relative shrink-0"
      style={{ width: 540, height: 460 }}>

      {/* Ambient under-glow */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-80 h-12 blur-[50px] rounded-full opacity-30"
        style={{ background: 'linear-gradient(90deg, #8b5cf6, #22d3ee, #f97316)' }} />

      {/* FK beam SVG layer — flat, behind 3D cards */}
      <svg
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {FK_BEAMS.map((b, i) => (
            <linearGradient key={i} id={`beam-grad-${i}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%"   stopColor={b.color} stopOpacity="0.9" />
              <stop offset="100%" stopColor={b.color} stopOpacity="0.2" />
            </linearGradient>
          ))}
          <filter id="beam-blur">
            <feGaussianBlur stdDeviation="1.2" />
          </filter>
        </defs>

        {FK_BEAMS.map((beam, i) => {
          const [x1, y1] = TABLE_CENTERS[beam.from]
          const [x2, y2] = TABLE_CENTERS[beam.to]
          const len = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
          return (
            <g key={i}>
              {/* Glow copy */}
              <line
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={beam.color} strokeWidth="3" strokeOpacity="0.12"
                filter="url(#beam-blur)"
              />
              {/* Main animated beam */}
              <motion.line
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={`url(#beam-grad-${i})`}
                strokeWidth="1.5"
                strokeDasharray="10 6"
                initial={{ strokeDashoffset: len }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 2.5 + i * 0.4, repeat: Infinity, ease: 'linear', delay: i * 0.6 }}
                style={{ opacity: 0.65 }}
              />
              {/* Traveling dot — use motion.g x/y (CSS transform) to avoid positionalValues crash */}
              <motion.g
                initial={{ x: x1, y: y1, opacity: 0 }}
                animate={{ x: [x1, x2, x2], y: [y1, y2, y2], opacity: [0, 1, 1, 0] }}
                transition={{ duration: 2.5 + i * 0.4, repeat: Infinity, delay: i * 0.6, ease: 'linear' }}
              >
                <circle r="3" fill={beam.color} filter="url(#beam-blur)" />
              </motion.g>
            </g>
          )
        })}
      </svg>

      {/* 3D scene container */}
      <div
        className="scene-3d"
        style={{ position: 'absolute', inset: 0 }}
      >
        <motion.div
          className="preserve-3d"
          style={{ position: 'absolute', inset: 0, willChange: 'transform' }}
          animate={{ rotateX: [10, 16, 10], rotateY: [-18, -8, -18] }}
          transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        >
          {CONSTELLATION_TABLES.map((table, i) => (
            <motion.div
              key={table.name}
              style={{
                position: 'absolute',
                left: `calc(50% - 85px + ${table.x}px)`,
                top:  `calc(50% - 72px + ${table.y}px)`,
                z:    table.z,
                width: 170,
              }}
              animate={{ y: [-7, 7, -7] }}
              transition={{
                duration: 4.8 + i * 1.4,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: table.floatDelay,
              }}
            >
              {/* Table card */}
              <div
                className="rounded-xl overflow-hidden relative"
                style={{
                  background: 'var(--card)',
                  border: `1px solid ${table.accent}30`,
                  boxShadow: `0 16px 48px rgba(0,0,0,0.4), 0 0 0 1px ${table.accent}14, inset 0 1px 0 rgba(255,255,255,0.05)`,
                }}
              >
                {/* Scanning light line */}
                <div
                  className="scan-line absolute left-0 right-0 h-[2px] pointer-events-none"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${table.accent}80, transparent)`,
                    animationDelay: `${i * 1.1}s`,
                  }}
                />
                {/* Header */}
                <div
                  className="px-3 py-2.5 flex items-center gap-2 border-b font-mono text-[10px] font-bold"
                  style={{
                    background: `${table.accent}18`,
                    borderColor: `${table.accent}28`,
                    color: table.accent,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full pulse-glow"
                    style={{ background: table.accent, boxShadow: `0 0 6px ${table.accent}` }}
                  />
                  {table.name}
                  <span className="ml-auto text-[7px] opacity-40 tracking-widest">TABLE</span>
                </div>
                {/* Columns */}
                {table.cols.map(col => (
                  <div
                    key={col.name}
                    className="flex items-center gap-2 px-3 py-[6px] border-b last:border-0 font-mono text-[9px]"
                    style={{ borderColor: `${table.accent}12` }}
                  >
                    {col.badge === 'PK' && (
                      <span style={{ color: '#fbbf24', fontSize: 9 }}>⬡</span>
                    )}
                    {col.badge === 'FK' && (
                      <span style={{ color: table.accent, fontSize: 10 }}>↗</span>
                    )}
                    {!col.badge && (
                      <span className="w-1.5 h-1.5 rounded-full shrink-0 opacity-25"
                        style={{ background: 'var(--text-muted)' }} />
                    )}
                    <span className="flex-1 truncate"
                      style={{ color: col.badge ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {col.name}
                    </span>
                    <span className="text-[7px] opacity-35 shrink-0"
                      style={{ color: 'var(--text-muted)' }}>
                      {col.type}
                    </span>
                    {col.badge && (
                      <span className="text-[7px] font-black shrink-0"
                        style={{ color: table.accent, opacity: 0.7 }}>
                        {col.badge}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {/* Table glow shadow */}
              <div
                className="absolute -bottom-2 left-8 right-8 h-5 blur-2xl rounded-full pointer-events-none"
                style={{ background: table.glow }}
              />
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Central orbit ring decoration */}
      <div
        className="absolute pointer-events-none orbit-cw opacity-[0.07] dark:opacity-[0.12]"
        style={{
          width: 320, height: 320,
          borderRadius: '50%',
          border: '1px dashed rgba(200,169,110,0.5)',
          top: '50%', left: '50%',
          marginTop: -160, marginLeft: -160,
        }}
      />
      <div
        className="absolute pointer-events-none orbit-ccw opacity-[0.04] dark:opacity-[0.07]"
        style={{
          width: 440, height: 440,
          borderRadius: '50%',
          border: '1px solid rgba(90,128,144,0.4)',
          top: '50%', left: '50%',
          marginTop: -220, marginLeft: -220,
        }}
      />
    </div>
  )
}

// ─── Loading Overlay ──────────────────────────────────────────────────────────
function LoadingOverlay({ message }: { message: string }) {
  const ORBIT_TABLES = [
    { name: 'users',   color: '#c8a96e', angle: 0   },
    { name: 'orders',  color: '#5a8090', angle: 120  },
    { name: 'products',color: '#a07060', angle: 240  },
  ]
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas/92 backdrop-blur-md"
    >
      {/* 3D orbit scene */}
      <div className="relative mb-10" style={{ width: 220, height: 220 }}>
        {/* Orbit ring */}
        <div className="absolute inset-0 orbit-cw rounded-full"
          style={{ border: '1px dashed rgba(200,169,110,0.2)' }} />
        <div className="absolute inset-4 orbit-ccw rounded-full"
          style={{ border: '1px dashed rgba(90,128,144,0.15)' }} />

        {/* Central NB logo pulsing — flex-centered to avoid transform-stack offset */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <motion.div
            animate={{ scale: [1, 1.08, 1], opacity: [0.8, 1, 0.8] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
            className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, var(--acc-a), var(--acc-c))',
              boxShadow: '0 0 40px rgba(200,169,110,0.35), 0 0 80px rgba(200,169,110,0.12)',
            }}
          >
            <span className="font-display text-xl font-black text-white">NB</span>
          </motion.div>
        </div>

        {/* Orbiting table cards */}
        {ORBIT_TABLES.map((t, i) => (
          <motion.div
            key={t.name}
            initial={{ rotate: t.angle }}
            animate={{ rotate: t.angle + 360 }}
            transition={{ duration: 8 + i * 2, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0"
            style={{ transformOrigin: '50% 50%' }}
          >
            <div
              className="absolute"
              style={{ top: '0%', left: '50%', transform: 'translateX(-50%) translateY(-50%)' }}
            >
              {/* Counter-rotate the label so text stays upright as the orbit arm rotates */}
              <motion.div
                className="font-mono text-[9px] font-bold px-2 py-1 rounded-lg"
                initial={{ rotate: -t.angle }}
                animate={{ rotate: -(t.angle + 360) }}
                transition={{ duration: 8 + i * 2, repeat: Infinity, ease: 'linear' }}
                style={{
                  background: 'var(--card)',
                  border: `1px solid ${t.color}40`,
                  color: t.color,
                  boxShadow: `0 4px 16px rgba(0,0,0,0.3), 0 0 12px ${t.color}20`,
                  whiteSpace: 'nowrap',
                }}
              >
                🗄 {t.name}
              </motion.div>
            </div>
          </motion.div>
        ))}

        {/* EQ bars at bottom */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex items-end gap-1">
          {['var(--acc-a)','var(--acc-b)','var(--acc-c)','var(--acc-a)','var(--acc-b)'].map((color, i) => (
            <motion.div
              key={i}
              className="w-1.5 rounded-sm"
              style={{ background: color, originY: 1, height: 20 }}
              animate={{ scaleY: [0.2, 1, 0.2] }}
              transition={{ duration: 0.7, delay: i * 0.11, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </div>
      </div>

      <p className="font-display text-3xl tracking-[0.22em] text-text-primary">
        {message.toUpperCase()}
      </p>
      <p className="font-mono text-[9px] text-text-muted mt-3 tracking-[0.35em] animate-pulse uppercase">
        Building Production Schema
      </p>
    </motion.div>
  )
}

// ─── Navbar ───────────────────────────────────────────────────────────────────
function Navbar({
  mode, isDark, onToggleTheme, onLogoClick, persona, onTheory,
}: {
  mode: AppMode; isDark: boolean;
  onToggleTheme: () => void; onLogoClick: () => void;
  persona: UserPersona; onTheory: () => void;
}) {
  const modeTag: Record<string, { label: string; color: string }> = {
    engineer: { label: 'DESIGN',  color: 'var(--acc-a)' },
    student:  { label: 'LEARN',   color: 'var(--acc-b)' },
    senior:   { label: 'AUDIT',   color: 'var(--acc-c)' },
  }

  return (
    <header className="sticky top-0 z-40 navbar-glass">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-3">

        {/* Logo */}
        <button onClick={onLogoClick}
          className="flex items-center gap-2.5 group shrink-0 select-none">
          <motion.div
            whileHover={{ scale: 1.08, rotate: 4 }}
            transition={{ type: 'spring', stiffness: 400, damping: 18 }}
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{
              background: 'linear-gradient(135deg, var(--acc-a), var(--acc-c))',
              boxShadow: '0 2px 10px rgba(200,169,110,0.25)',
            }}
          >
            <span className="font-display text-[10px] leading-none font-black text-white">
              NB
            </span>
          </motion.div>
          <span className="font-display text-base tracking-[0.22em] text-text-primary hidden sm:block">
            NORMBASE
          </span>
        </button>

        {/* Breadcrumb */}
        {mode === 'theory' ? (
          <div className="flex items-center gap-1.5 text-[11px]">
            <ChevronRight size={11} className="text-text-muted" />
            <span className="font-mono font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--acc-b)' }}>
              THEORY
            </span>
          </div>
        ) : mode !== 'landing' && persona && modeTag[persona] && (
          <div className="flex items-center gap-1.5 text-[11px]">
            <ChevronRight size={11} className="text-text-muted" />
            <span className="font-mono font-semibold uppercase tracking-[0.18em]"
              style={{ color: modeTag[persona].color }}>
              {modeTag[persona].label}
            </span>
          </div>
        )}

        <div className="flex-1" />

        {/* Theory nav link */}
        <motion.button
          onClick={onTheory}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className={cn(
            'hidden sm:flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.15em] px-3 py-1.5 rounded-lg border transition-all',
            mode === 'theory'
              ? 'border-[var(--acc-b)] text-[var(--acc-b)] bg-[var(--acc-b)]/10'
              : 'border-border text-text-muted hover:text-text-primary hover:border-[var(--acc-b)]/50'
          )}
        >
          📖 Theory
        </motion.button>

        {/* Theme toggle */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onToggleTheme}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface/60 hover:bg-hover transition-all text-[10px] font-mono uppercase tracking-[0.15em] text-text-muted"
          aria-label="Toggle theme"
        >
          <AnimatePresence mode="wait">
            <motion.span
              key={isDark ? 'd' : 'l'}
              initial={{ rotate: -20, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: 20, opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.15 }}
              className="flex items-center"
            >
              {isDark
                ? <Sun size={12} className="text-[var(--acc-gold)]" />
                : <Moon size={12} style={{ color: 'var(--acc-a)' }} />
              }
            </motion.span>
          </AnimatePresence>
          <span className="hidden sm:block">{isDark ? 'Light' : 'Dark'}</span>
        </motion.button>
      </div>
    </header>
  )
}

// ─── 3D Glass Feature Card ────────────────────────────────────────────────────
interface FeatureCardProps {
  accent: string
  glow: string
  number: string
  icon: React.ReactNode
  title: string
  subtitle: string
  bullets: string[]
  cta: string
  onClick: () => void
}

function GlassFeatureCard({ accent, glow, number, icon, title, subtitle, bullets, cta, onClick }: FeatureCardProps) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{
        y: -18,
        rotateX: 6,
        rotateY: -4,
        scale: 1.02,
        transition: { type: 'spring', stiffness: 280, damping: 20 },
      }}
      whileTap={{ scale: 0.97 }}
      style={{ transformStyle: 'preserve-3d', perspective: '900px' }}
      className="group w-full text-left cursor-pointer relative"
    >
      {/* Holographic outer border on hover */}
      <motion.div
        className="absolute inset-0 rounded-2xl pointer-events-none"
        style={{ background: accent, opacity: 0, filter: 'blur(24px)', transform: 'translateZ(-12px) scale(1.05)' }}
        whileHover={{ opacity: 0.15 }}
        transition={{ duration: 0.3 }}
      />

      <div
        className="relative rounded-2xl overflow-hidden h-full"
        style={{
          background: 'var(--card)',
          border: `1px solid ${accent}22`,
          boxShadow: `0 8px 40px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)`,
        }}
      >
        {/* Accent top bar with glow */}
        <div className="h-[2px] w-full" style={{ background: accent, boxShadow: `0 0 12px ${accent}` }} />

        {/* Inner card shimmer on hover */}
        <motion.div
          className="absolute inset-0 pointer-events-none rounded-2xl"
          style={{
            background: `linear-gradient(135deg, ${accent}08 0%, transparent 60%)`,
            opacity: 0,
          }}
          whileHover={{ opacity: 1 }}
          transition={{ duration: 0.35 }}
        />

        <div className="p-7 space-y-5 relative">
          {/* Header row */}
          <div className="flex items-start justify-between">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: `${accent}18`, border: `1px solid ${accent}28` }}
            >
              <span style={{ color: accent }}>{icon}</span>
            </div>
            <span className="font-mono text-[8px] uppercase tracking-[0.35em]"
              style={{ color: accent, opacity: 0.6 }}>
              {number}
            </span>
          </div>

          {/* Title */}
          <div className="-mt-1">
            <h3 className="font-display text-[1.8rem] leading-[1.05] text-text-primary">
              {title}
            </h3>
          </div>

          {/* Divider */}
          <div className="h-px" style={{ background: `${accent}18` }} />

          {/* Bullets */}
          <ul className="space-y-2.5">
            {bullets.map((b, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[12.5px] text-text-secondary leading-snug">
                <span
                  className="shrink-0 mt-[5px] w-1 h-1 rounded-full"
                  style={{ background: accent, boxShadow: `0 0 4px ${accent}` }}
                />
                {b}
              </li>
            ))}
          </ul>

          {/* CTA */}
          <motion.div
            className="flex items-center justify-between px-4 py-3 rounded-xl font-display text-[15px] text-white mt-1"
            style={{ background: accent, boxShadow: `0 2px 12px ${glow}` }}
            whileHover={{ letterSpacing: '0.03em' }}
            transition={{ duration: 0.2 }}
          >
            <span>{cta}</span>
            <ArrowRight size={14} className="group-hover:translate-x-1.5 transition-transform duration-200" />
          </motion.div>
        </div>
      </div>
    </motion.button>
  )
}

// ─── Marquee Ticker ───────────────────────────────────────────────────────────
const MARQUEE_ITEMS = [
  'BCNF', '3NF', '2NF', 'NORMALIZATION', 'CONCURRENCY',
  'DDL GENERATION', 'FOREIGN KEYS', 'INDEXES', 'SCHEMA AUDIT',
  'POSTGRESQL', 'HOTSPOT DETECTION', 'MIGRATION SCRIPTS',
  'ERD DIAGRAMS', 'BOYCE-CODD', 'FUNCTIONAL DEPS',
]

function MarqueeTicker() {
  return (
    <div className="overflow-hidden py-[10px] relative"
      style={{
        borderTop: '1px solid rgba(139,92,246,0.15)',
        borderBottom: '1px solid rgba(139,92,246,0.15)',
        background: 'linear-gradient(90deg, rgba(139,92,246,0.04) 0%, rgba(34,211,238,0.04) 50%, rgba(249,115,22,0.04) 100%)',
      }}>
      {/* Left/right fade masks */}
      <div className="absolute left-0 top-0 bottom-0 w-20 z-10 pointer-events-none"
        style={{ background: 'linear-gradient(to right, var(--canvas), transparent)' }} />
      <div className="absolute right-0 top-0 bottom-0 w-20 z-10 pointer-events-none"
        style={{ background: 'linear-gradient(to left, var(--canvas), transparent)' }} />

      <div className="marquee-track">
        {[0, 1].map(rep => (
          <div key={rep} className="flex items-center gap-8 px-4 shrink-0">
            {MARQUEE_ITEMS.map((t, i) => (
              <span key={t}
                className="flex items-center gap-2.5 font-mono text-[9px] tracking-[0.32em] uppercase whitespace-nowrap"
                style={{ color: 'var(--text-muted)' }}
              >
                <span style={{
                  color: 'var(--acc-a)',
                  fontSize: 6,
                  opacity: 0.5,
                }}>◆</span>
                {t}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Landing Page ─────────────────────────────────────────────────────────────
function LandingPage({
  onSelectPersonaAndMode,
}: {
  onSelectPersonaAndMode: (p: UserPersona, m: AppMode) => void
}) {
  const { scrollY } = useScroll()
  const titleY   = useSpring(useTransform(scrollY, [0, 700], [0, -80]),  { stiffness: 70, damping: 18 })
  const outlineY = useSpring(useTransform(scrollY, [0, 700], [0,  30]),  { stiffness: 70, damping: 18 })
  const rightY   = useSpring(useTransform(scrollY, [0, 700], [0, -40]),  { stiffness: 70, damping: 18 })
  const opacity  = useTransform(scrollY, [0, 400], [1, 0])

  const CARDS = [
    {
      accent: 'var(--acc-a)',
      glow: 'rgba(200,169,110,0.28)',
      number: '01 / SCHEMA ARCHITECT',
      icon: <Zap size={18} />,
      title: 'Schema Architect',
      subtitle: 'Describe any system in plain English — get 8-15 production tables',
      bullets: [
        'Generates all tables a real system needs — not toy 3-table demos',
        'BCNF enforced: partial deps, transitive deps, multi-valued deps eliminated',
        'Concurrency hotspots flagged: SELECT FOR UPDATE, SKIP LOCKED, optimistic locking',
        'Full PostgreSQL DDL with CHECK constraints, partial indexes, and audit columns',
      ],
      cta: 'Design Now',
      onClick: () => onSelectPersonaAndMode('engineer', 'design'),
    },
    {
      accent: 'var(--acc-b)',
      glow: 'rgba(90,128,144,0.25)',
      number: '02 / LEARN BY BUILDING',
      icon: <BookOpen size={18} />,
      title: 'Learn by Building',
      subtitle: 'Build every table yourself — real-time normalization tutor watching over you',
      bullets: [
        'Blank canvas: every column, type, and constraint is yours to decide',
        'Live NF feedback: know exactly which normal form you are at and what breaks it',
        'Schema health score updates as you type — see the impact of every decision',
        'Guided hints surface context-aware PK / FK / audit column suggestions',
      ],
      cta: 'Start Building',
      onClick: () => onSelectPersonaAndMode('student', 'design'),
    },
    {
      accent: 'var(--acc-c)',
      glow: 'rgba(160,112,96,0.25)',
      number: '03 / AUDIT & ANALYZE',
      icon: <Search size={18} />,
      title: 'Audit & Analyze',
      subtitle: 'Paste any production DDL — get a surgical normalization report in seconds',
      bullets: [
        'FD inference engine detects hidden functional dependencies you never documented',
        '1NF through BCNF breakdown: exact failing FDs with table and column references',
        'Migration scripts with UP / DOWN SQL, rollback procedures, and risk rating',
        'Concurrency report: lock contention, isolation level mismatches, deadlock patterns',
      ],
      cta: 'Run Audit',
      onClick: () => onSelectPersonaAndMode('senior', 'analyze'),
    },
  ]

  const QUICK = [
    { label: 'Design Schema',     accent: 'var(--acc-a)', p: 'engineer' as UserPersona, m: 'design'  as AppMode },
    { label: 'Learn by Building', accent: 'var(--acc-b)', p: 'student'  as UserPersona, m: 'design'  as AppMode },
    { label: 'Audit DDL',         accent: 'var(--acc-c)', p: 'senior'   as UserPersona, m: 'analyze' as AppMode },
    { label: 'DBMS Theory',       accent: 'var(--acc-b)', p: null       as UserPersona, m: 'theory'  as AppMode },
  ]

  return (
    <div className="relative overflow-x-hidden">
      {/* Full-screen space environment */}
      <SpaceBackground />

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 min-h-[calc(100vh-56px)] flex flex-col lg:flex-row items-center gap-12 lg:gap-8 py-16">

        {/* Left — editorial 3D typography */}
        <div className="flex-1 space-y-8 text-center lg:text-left">

          {/* Live badge */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[9px] font-mono uppercase tracking-[0.3em]"
            style={{
              background: 'rgba(139,92,246,0.07)',
              border: '1px solid rgba(139,92,246,0.2)',
              color: 'var(--text-muted)',
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full pulse-glow"
              style={{ background: 'var(--acc-a)', boxShadow: '0 0 6px var(--acc-a)' }}
            />
            Database Design Studio
          </motion.div>

          {/* 3D extruded title */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.15 }}
          >
            <h1 className="font-display leading-[0.88] select-none">
              {/* "Design" — fastest parallax, up */}
              <motion.span
                style={{ y: titleY, display: 'block' }}
                className="text-[clamp(52px,8.5vw,116px)] font-black"
              >
                <span className="text-extrude-violet" style={{ color: 'var(--text-primary)' }}>
                  Design
                </span>
              </motion.span>

              {/* "Databases" — outline/stroke, anchored */}
              <motion.span
                style={{ y: outlineY, display: 'block' }}
                className="text-[clamp(52px,8.5vw,116px)] font-black italic block"
              >
                <span style={{
                  WebkitTextStroke: '1.5px var(--acc-b)',
                  color: 'transparent',
                  textShadow: '0 0 60px rgba(34,211,238,0.2)',
                }}>
                  Databases
                </span>
              </motion.span>

              {/* "Right." — slower parallax, accent color with glow */}
              <motion.span
                style={{ y: rightY, display: 'block' }}
                className="text-[clamp(52px,8.5vw,116px)] font-black"
              >
                <span style={{ color: 'var(--acc-a)' }}>
                  Right.
                </span>
              </motion.span>
            </h1>
          </motion.div>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.45 }}
            className="text-base text-text-secondary max-w-md leading-relaxed mx-auto lg:mx-0"
          >
            Schema intelligence, BCNF normalization, concurrency
            analysis, and migration scripts — all in one studio.
          </motion.p>

          {/* CTA pills */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.62 }}
            className="flex flex-wrap gap-3 justify-center lg:justify-start"
          >
            {QUICK.map(({ label, accent, p, m }, i) => (
              <motion.button
                key={label}
                onClick={() => onSelectPersonaAndMode(p, m)}
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.96 }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium transition-all"
                style={{
                  border: `1px solid ${accent}38`,
                  color: accent,
                  background: `${accent}0a`,
                }}
              >
                {label}
                <ArrowRight size={12} />
              </motion.button>
            ))}
          </motion.div>

          {/* Stat pills */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="flex items-center gap-4 flex-wrap justify-center lg:justify-start"
          >
            {[
              { n: '100%', t: 'Private',  c: 'var(--acc-a)' },
              { n: 'BCNF', t: 'Max Form', c: 'var(--acc-b)' },
              { n: '<2s',  t: 'Generate', c: 'var(--acc-c)' },
            ].map(({ n, t, c }) => (
              <div key={n}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-mono"
                style={{
                  background: `${c}0a`,
                  border: `1px solid ${c}22`,
                }}>
                <span className="font-bold" style={{ color: c }}>{n}</span>
                <span className="text-text-muted">{t}</span>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Right — Schema Constellation 3D */}
        <motion.div
          style={{ y: outlineY }}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease: [0.23, 1, 0.32, 1] }}
        >
          <SchemaConstellation />
        </motion.div>
      </div>

      {/* Scroll fade indicator */}
      <motion.div
        style={{ opacity }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2"
      >
        <span className="font-mono text-[8px] tracking-[0.4em] uppercase text-text-muted">Scroll</span>
        <motion.div
          animate={{ y: [0, 6, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          className="w-px h-8"
          style={{ background: 'linear-gradient(to bottom, var(--acc-a), transparent)' }}
        />
      </motion.div>

      {/* ── Marquee ────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7 }}
      >
        <MarqueeTicker />
      </motion.div>

      {/* ── Feature Cards ──────────────────────────────────────────────────── */}
      <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 py-24 space-y-16">

        {/* 3D Glass cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-stretch">
          {CARDS.map((card, i) => (
            <motion.div
              key={i}
              className="card-reveal"
              initial={{ opacity: 0, y: 70, rotateX: 10 }}
              whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
              viewport={{ once: true, margin: '-30px' }}
              transition={{
                duration: 0.85,
                delay: i * 0.15,
                ease: [0.23, 1, 0.32, 1],
              }}
              style={{ transformPerspective: 1100 }}
            >
              <GlassFeatureCard {...card} />
            </motion.div>
          ))}
        </div>

        {/* ── Stats strip ──────────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="relative rounded-2xl overflow-hidden p-8"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* Top accent line */}
          <div className="absolute top-0 left-8 right-8 h-px rounded-full"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(139,92,246,0.3), rgba(34,211,238,0.3), transparent)' }} />

          <div className="relative flex items-center justify-around flex-wrap gap-8">
            {[
              { val: '100%', label: 'Private · zero data sent', c: 'var(--acc-a)' },
              { val: 'BCNF', label: 'Highest normal form',      c: 'var(--acc-b)' },
              { val: '<2s',  label: 'Schema generation',        c: 'var(--acc-c)' },
            ].map(({ val, label, c }) => (
              <motion.div
                key={val}
                whileHover={{ y: -4, scale: 1.04 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                className="text-center space-y-1.5"
              >
                <p
                  className="font-display text-[2.4rem] leading-none font-black"
                  style={{ color: c }}
                >
                  {val}
                </p>
                <p className="font-mono text-[8.5px] text-text-muted uppercase tracking-[0.24em]">
                  {label}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  )
}

// ─── Fun Error Card — shown when AI is unavailable ────────────────────────────
const FUN_MESSAGES = [
  { emoji: '😴', title: "Our AI is catching some Z's", body: "The schema wizard dozed off mid-thought. Give it a sec — it'll wake up refreshed and ready to architect." },
  { emoji: '☕', title: "Coffee break in progress", body: "The AI stepped away for a triple espresso. High demand right now. Try again in just a moment!" },
  { emoji: '🧙', title: "The wizard stepped out", body: "Our schema oracle is consulting the ancient database scrolls. It'll be right back with wisdom." },
  { emoji: '🚀', title: "Launching to the cloud", body: "Servers are taking a quick breather. We're coming right back — faster than ever." },
  { emoji: '🌙', title: "Stargazing for a bit", body: "Even AIs need to look at the stars sometimes. We'll be back before you can say 'third normal form'." },
]

function FunErrorCard({ onRetry, accent = 'var(--acc-a)' }: { onRetry: () => void; accent?: string }) {
  const [msgIndex] = useState(() => Math.floor(Math.random() * FUN_MESSAGES.length))
  const msg = FUN_MESSAGES[msgIndex]

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      className="rounded-2xl border overflow-hidden"
      style={{ borderColor: accent, background: 'var(--card)' }}
    >
      <div className="px-6 pt-6 pb-4" style={{ background: `color-mix(in srgb, ${accent} 6%, var(--surface))` }}>
        <motion.div
          animate={{ y: [0, -6, 0], rotate: [0, 4, -4, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          className="text-4xl mb-3 select-none"
        >
          {msg.emoji}
        </motion.div>
        <p className="font-display text-[1.4rem] leading-[1.2] text-text-primary">
          {msg.title}
        </p>
        <p className="text-sm text-text-secondary mt-2 leading-relaxed max-w-sm">
          {msg.body}
        </p>
      </div>
      <div className="px-6 py-4 flex items-center justify-between border-t border-border">
        <p className="text-[10px] font-mono text-text-muted tracking-[0.18em] uppercase">
          We'll be back shortly ✦
        </p>
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={onRetry}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all"
          style={{ background: accent }}
        >
          <RefreshCw size={11} />
          Try again
        </motion.button>
      </div>
    </motion.div>
  )
}

// ─── 3D Design Preview (right panel in Design mode) ───────────────────────────
function Design3DPreview() {
  return (
    <div className="relative w-full h-full overflow-hidden" aria-hidden>
      {/* Header label */}
      <div className="absolute top-3 left-4 flex items-center gap-1.5 z-10 opacity-40">
        <div className="w-1 h-3 rounded-full" style={{ background: 'var(--acc-a)' }} />
        <span className="font-mono text-[8px] tracking-[0.3em] text-text-muted uppercase">Live Schema Preview</span>
      </div>

      {/* Table card 1: users */}
      <div className="absolute float-0"
        style={{
          top: '8%', left: '4%', width: 158,
          transform: 'perspective(700px) rotateY(-14deg) rotateX(7deg)',
          background: 'var(--card)',
          border: '1px solid rgba(200,169,110,0.3)',
          borderRadius: 12,
          boxShadow: '0 10px 32px rgba(0,0,0,0.3), 0 0 0 1px rgba(200,169,110,0.1)',
          willChange: 'transform',
        }}
      >
        <div className="px-2.5 py-1.5 flex items-center gap-1.5 rounded-t-xl" style={{ background: 'rgba(200,169,110,0.1)', borderBottom: '1px solid rgba(200,169,110,0.18)' }}>
          <span className="text-xs">👤</span>
          <span className="font-mono text-[10px] font-bold" style={{ color: '#c8a96e' }}>users</span>
          <span className="ml-auto text-[7px] font-mono opacity-35">BCNF</span>
        </div>
        {[['🔑','id','BIGSERIAL'],['📧','email','VARCHAR'],['🏷','name','TEXT'],['⏰','created_at','TIMESTAMPTZ']].map(([ic,col,tp],ci)=>(
          <div key={ci} className="flex items-center gap-1.5 px-2.5 py-[3px]" style={{ borderBottom: ci<3?'1px solid rgba(200,169,110,0.07)':'none' }}>
            <span className="text-[8px] opacity-55">{ic}</span>
            <span className="font-mono text-[9px] text-text-muted">{col}</span>
            <span className="ml-auto font-mono text-[7px] opacity-28">{tp}</span>
          </div>
        ))}
      </div>

      {/* Table card 2: orders */}
      <div className="absolute float-1"
        style={{
          top: '20%', left: '52%', width: 154,
          transform: 'perspective(700px) rotateY(12deg) rotateX(-5deg)',
          background: 'var(--card)',
          border: '1px solid rgba(90,128,144,0.3)',
          borderRadius: 12,
          boxShadow: '0 10px 32px rgba(0,0,0,0.3), 0 0 0 1px rgba(90,128,144,0.1)',
          willChange: 'transform',
        }}
      >
        <div className="px-2.5 py-1.5 flex items-center gap-1.5 rounded-t-xl" style={{ background: 'rgba(90,128,144,0.1)', borderBottom: '1px solid rgba(90,128,144,0.18)' }}>
          <span className="text-xs">🛒</span>
          <span className="font-mono text-[10px] font-bold" style={{ color: '#5a8090' }}>orders</span>
          <span className="ml-auto text-[7px] font-mono opacity-35">BCNF</span>
        </div>
        {[['🔑','id','BIGSERIAL'],['🔗','user_id','BIGINT'],['💰','total','DECIMAL'],['🏷','status','VARCHAR']].map(([ic,col,tp],ci)=>(
          <div key={ci} className="flex items-center gap-1.5 px-2.5 py-[3px]" style={{ borderBottom: ci<3?'1px solid rgba(90,128,144,0.07)':'none' }}>
            <span className="text-[8px] opacity-55">{ic}</span>
            <span className="font-mono text-[9px] text-text-muted">{col}</span>
            <span className="ml-auto font-mono text-[7px] opacity-28">{tp}</span>
          </div>
        ))}
      </div>

      {/* Table card 3: products */}
      <div className="absolute float-2"
        style={{
          top: '54%', left: '6%', width: 154,
          transform: 'perspective(700px) rotateY(-8deg) rotateX(10deg)',
          background: 'var(--card)',
          border: '1px solid rgba(160,112,96,0.3)',
          borderRadius: 12,
          boxShadow: '0 10px 32px rgba(0,0,0,0.28)',
          willChange: 'transform',
        }}
      >
        <div className="px-2.5 py-1.5 flex items-center gap-1.5 rounded-t-xl" style={{ background: 'rgba(160,112,96,0.1)', borderBottom: '1px solid rgba(160,112,96,0.18)' }}>
          <span className="text-xs">📦</span>
          <span className="font-mono text-[10px] font-bold" style={{ color: '#a07060' }}>products</span>
          <span className="ml-auto text-[7px] font-mono opacity-35">BCNF</span>
        </div>
        {[['🔑','id','BIGSERIAL'],['🏷','name','TEXT'],['💰','price','DECIMAL'],['📊','stock','INTEGER']].map(([ic,col,tp],ci)=>(
          <div key={ci} className="flex items-center gap-1.5 px-2.5 py-[3px]" style={{ borderBottom: ci<3?'1px solid rgba(160,112,96,0.07)':'none' }}>
            <span className="text-[8px] opacity-55">{ic}</span>
            <span className="font-mono text-[9px] text-text-muted">{col}</span>
            <span className="ml-auto font-mono text-[7px] opacity-28">{tp}</span>
          </div>
        ))}
      </div>

      {/* Table card 4: payments */}
      <div className="absolute float-3"
        style={{
          top: '63%', left: '52%', width: 148,
          transform: 'perspective(700px) rotateY(10deg) rotateX(-7deg)',
          background: 'var(--card)',
          border: '1px solid rgba(122,143,106,0.3)',
          borderRadius: 12,
          boxShadow: '0 10px 32px rgba(0,0,0,0.25)',
          willChange: 'transform',
        }}
      >
        <div className="px-2.5 py-1.5 flex items-center gap-1.5 rounded-t-xl" style={{ background: 'rgba(122,143,106,0.1)', borderBottom: '1px solid rgba(122,143,106,0.18)' }}>
          <span className="text-xs">💳</span>
          <span className="font-mono text-[10px] font-bold" style={{ color: '#7a8f6a' }}>payments</span>
          <span className="ml-auto text-[7px] font-mono opacity-35">BCNF</span>
        </div>
        {[['🔑','id','BIGSERIAL'],['🔗','order_id','BIGINT'],['💰','amount','DECIMAL']].map(([ic,col,tp],ci)=>(
          <div key={ci} className="flex items-center gap-1.5 px-2.5 py-[3px]" style={{ borderBottom: ci<2?'1px solid rgba(122,143,106,0.07)':'none' }}>
            <span className="text-[8px] opacity-55">{ic}</span>
            <span className="font-mono text-[9px] text-text-muted">{col}</span>
            <span className="ml-auto font-mono text-[7px] opacity-28">{tp}</span>
          </div>
        ))}
      </div>

      {/* FK connection lines — viewBox 440×360 matches card % positions so paths land on card edges */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 440 360" preserveAspectRatio="none">
        <defs>
          <linearGradient id="p_fg1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c8a96e" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#5a8090" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id="p_fg2" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#5a8090" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#7a8f6a" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        {/* FK beam 1: users right-edge (176,71) → orders left-edge (228,113) */}
        <path d="M 176 71 C 208 71 208 113 226 113" stroke="url(#p_fg1)" strokeWidth="1.5" fill="none"
          strokeDasharray="5 3" opacity="0.65"
          style={{ animation: 'beam-travel 2s linear infinite' }} />
        {/* FK beam 2: orders bottom-center (307,158) → payments top-center (303,239) */}
        <path d="M 307 158 C 307 200 303 218 303 237" stroke="url(#p_fg2)" strokeWidth="1.5" fill="none"
          strokeDasharray="5 3" opacity="0.55"
          style={{ animation: 'beam-travel 3s linear infinite', animationDelay: '1.2s' }} />
      </svg>

      {/* Decorative orbit rings */}
      <div className="absolute bottom-4 right-5 orbit-cw"
        style={{ width: 56, height: 56, border: '1.5px solid var(--acc-a)', borderRadius: '50%', opacity: 0.06 }} />
      <div className="absolute top-5 right-4 orbit-ccw"
        style={{ width: 36, height: 36, border: '1px solid var(--acc-b)', borderRadius: '50%', opacity: 0.05 }} />
    </div>
  )
}

// ─── 3D Analysis Pipeline Visual (right panel in Analyze mode) ────────────────
function Analyze3DVisual() {
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center py-8 px-4 overflow-hidden gap-2" aria-hidden>
      {/* Header */}
      <div className="absolute top-3 left-4 flex items-center gap-1.5 opacity-40">
        <div className="w-1 h-3 rounded-full" style={{ background: 'var(--acc-c)' }} />
        <span className="font-mono text-[8px] tracking-[0.3em] text-text-muted uppercase">Analysis Engine</span>
      </div>

      {/* Stage 1: Raw DDL */}
      <div className="float-0 w-full rounded-xl overflow-hidden"
        style={{
          background: 'var(--card)', border: '1px solid rgba(160,112,96,0.3)',
          boxShadow: '0 8px 28px rgba(0,0,0,0.25)',
          transform: 'perspective(600px) rotateX(4deg)',
        }}
      >
        <div className="px-3 py-2 flex items-center gap-2" style={{ background: 'rgba(160,112,96,0.1)', borderBottom: '1px solid rgba(160,112,96,0.18)' }}>
          <span>📄</span>
          <span className="font-mono text-[10px] font-bold" style={{ color: '#a07060' }}>Raw DDL Input</span>
          <span className="ml-auto font-mono text-[7px] opacity-40">schema.sql</span>
        </div>
        <div className="px-3 py-2">
          <p className="font-mono text-[8px] leading-relaxed opacity-50" style={{ color: 'var(--text-muted)' }}>
            {'CREATE TABLE orders (\n  customer_name VARCHAR,\n  city TEXT, ...\n)'}
          </p>
        </div>
      </div>

      {/* Arrow 1 */}
      <div className="flex flex-col items-center opacity-45 my-0.5">
        <div className="w-px h-5" style={{ background: 'linear-gradient(to bottom, rgba(160,112,96,0.5), rgba(200,169,110,0.5))' }} />
        <div style={{ borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderTop: '6px solid rgba(200,169,110,0.6)' }} />
      </div>

      {/* Stage 2: FD Engine */}
      <div className="float-1 w-full rounded-xl overflow-hidden"
        style={{
          background: 'var(--card)', border: '1px solid rgba(200,169,110,0.3)',
          boxShadow: '0 8px 28px rgba(0,0,0,0.25)',
        }}
      >
        <div className="px-3 py-2 flex items-center gap-2" style={{ background: 'rgba(200,169,110,0.1)', borderBottom: '1px solid rgba(200,169,110,0.18)' }}>
          <span>🔍</span>
          <span className="font-mono text-[10px] font-bold" style={{ color: '#c8a96e' }}>FD Analysis Engine</span>
          <span className="ml-auto flex items-end gap-0.5">
            {[0,1,2,3].map(b => (
              <span key={b} className="w-1 rounded-full eq-bar inline-block"
                style={{ height: 12, background: '#c8a96e', opacity: 0.7, animationDelay: `${b*0.18}s` }} />
            ))}
          </span>
        </div>
        <div className="px-3 py-2 flex flex-wrap gap-1">
          {['Partial FD','Transitive FD','Candidate Keys','BCNF Check'].map(t => (
            <span key={t} className="text-[7px] font-mono px-1.5 py-0.5 rounded"
              style={{ background: 'rgba(200,169,110,0.1)', border: '1px solid rgba(200,169,110,0.2)', color: 'rgba(200,169,110,0.8)' }}>
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Arrow 2 */}
      <div className="flex flex-col items-center opacity-45 my-0.5">
        <div className="w-px h-5" style={{ background: 'linear-gradient(to bottom, rgba(200,169,110,0.5), rgba(90,128,144,0.5))' }} />
        <div style={{ borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderTop: '6px solid rgba(90,128,144,0.6)' }} />
      </div>

      {/* Stage 3: BCNF Output */}
      <div className="float-2 w-full rounded-xl overflow-hidden"
        style={{
          background: 'var(--card)', border: '1px solid rgba(90,128,144,0.3)',
          boxShadow: '0 8px 28px rgba(0,0,0,0.25)',
          transform: 'perspective(600px) rotateX(-4deg)',
        }}
      >
        <div className="px-3 py-2 flex items-center gap-2" style={{ background: 'rgba(90,128,144,0.1)', borderBottom: '1px solid rgba(90,128,144,0.18)' }}>
          <span>✅</span>
          <span className="font-mono text-[10px] font-bold" style={{ color: '#5a8090' }}>BCNF Schema Output</span>
          <span className="ml-auto text-[7px] font-mono px-1.5 py-0.5 rounded"
            style={{ background: 'rgba(90,128,144,0.2)', color: '#5a8090' }}>BCNF ✓</span>
        </div>
        <div className="px-3 py-2 flex flex-wrap gap-1">
          {['Migration UP','Migration DOWN','Risk Report','Concurrency'].map(t => (
            <span key={t} className="text-[7px] font-mono px-1.5 py-0.5 rounded"
              style={{ background: 'rgba(90,128,144,0.1)', border: '1px solid rgba(90,128,144,0.2)', color: 'rgba(90,128,144,0.8)' }}>
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Orbit ring */}
      <div className="absolute bottom-3 right-3 orbit-cw"
        style={{ width: 50, height: 50, border: '1.5px solid var(--acc-c)', borderRadius: '50%', opacity: 0.06 }} />
    </div>
  )
}

// ─── App 3D Background (design / analyze modes) ───────────────────────────────
function AppBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }} aria-hidden>
      {/* Perspective grid floor with march animation */}
      <div className="absolute bottom-0 left-0 right-0" style={{ height: '40%' }}>
        <div className="grid-floor grid-march absolute inset-0" style={{ opacity: 0.28 }} />
        <div className="absolute inset-0"
          style={{ background: 'linear-gradient(to top, var(--canvas) 0%, transparent 65%)' }} />
      </div>
      {/* Soft color halos */}
      <div className="absolute rounded-full blur-[160px]"
        style={{ width: '44rem', height: '44rem', top: '-12%', left: '-8%', background: 'var(--acc-a)', opacity: 0.055 }} />
      <div className="absolute rounded-full blur-[140px]"
        style={{ width: '38rem', height: '38rem', bottom: '-5%', right: '-5%', background: 'var(--acc-b)', opacity: 0.04 }} />
      <div className="absolute rounded-full blur-[120px]"
        style={{ width: '28rem', height: '28rem', top: '30%', right: '15%', background: 'var(--acc-c)', opacity: 0.03 }} />
      {/* Floating micro-particles */}
      <div className="absolute rounded-full particle particle-1"
        style={{ top: '14%', left: '8%',  width: 3, height: 3, background: 'var(--acc-a)', opacity: 0.5 }} />
      <div className="absolute rounded-full particle particle-3"
        style={{ top: '72%', left: '92%', width: 2, height: 2, background: 'var(--acc-b)', opacity: 0.5 }} />
      <div className="absolute rounded-full particle particle-2"
        style={{ top: '38%', left: '5%',  width: 2, height: 2, background: 'var(--acc-c)', opacity: 0.4 }} />
      {/* Floating geometric accents */}
      <div className="absolute float-0"
        style={{ top: '20%', right: '6%', width: 72, height: 72, border: '1px solid var(--acc-a)', borderRadius: '50%', opacity: 0.06 }} />
      <div className="absolute float-1"
        style={{ top: '60%', left: '3%', width: 48, height: 48, border: '1px solid var(--acc-b)', transform: 'rotate(45deg)', opacity: 0.05 }} />
      <div className="absolute float-2"
        style={{ top: '35%', right: '3%', width: 32, height: 32, border: '1px solid var(--acc-c)', transform: 'rotate(22deg)', opacity: 0.04 }} />
    </div>
  )
}

// ─── Design Mode ──────────────────────────────────────────────────────────────
function DesignMode({
  loading, error, onClearError, persona,
}: {
  loading: boolean; error: string | null; onClearError: () => void; persona: UserPersona;
}) {
  const [description, setDescription] = useState('')

  const personaPrompts: Record<string, string[]> = {
    engineer: [
      '🚀 SaaS billing system with subscriptions, plans, and invoices',
      '🏗️ Multi-tenant B2B platform with organizations and workspaces',
      '📦 Logistics platform with shipments, routes, and driver management',
    ],
    student: [
      '📚 Library system with books, members, and borrowings',
      '🎓 School management with students, teachers, and grades',
      '🏪 Small shop with products, customers, and orders',
    ],
    senior: [
      '🏦 Legacy banking system — analyze existing schema',
      '🛒 E-commerce platform with performance bottlenecks',
      '🏥 Hospital records system needing normalization review',
    ],
  }

  const placeholders: Record<string, string> = {
    engineer: 'e.g. A SaaS analytics platform with multi-tenant workspaces, usage-based billing, and API key management…',
    student:  'e.g. A library where members can borrow books and librarians manage returns and fines…',
    senior:   'Describe your existing system or paste a description of what it does…',
  }

  const modeInfo: Record<string, { title: string; sub: string; accent: string }> = {
    engineer: { title: 'Schema Architect', sub: 'Describe any product in plain English. Get 8–15 production-grade entities, full BCNF normalization, concurrency analysis, and executable DDL — the complete picture a DBA would draw.', accent: 'var(--acc-a)' },
    student:  { title: 'Learn by Building', sub: 'Design every column yourself. A live normalization tutor watches each decision: flags NF violations, suggests indexes, and explains why real systems are designed the way they are.', accent: 'var(--acc-b)' },
    senior:   { title: 'Schema Reference', sub: 'Generate a comprehensive reference schema for any domain, or switch to Audit Mode to run a full normalization and concurrency analysis on your existing DDL.', accent: 'var(--acc-c)' },
  }

  const info = persona ? modeInfo[persona] : modeInfo.engineer
  const hints = persona ? personaPrompts[persona] || [] : []

  const fireDesign = (prompt: string) => {
    const text = prompt.trim()
    if (!text) return
    window.dispatchEvent(new CustomEvent('normbase:design', { detail: text }))
  }

  return (
    <div className="relative min-h-screen">
      <AppBackground />
      <div className="relative z-10 max-w-[1120px] mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-10 lg:gap-14 items-start">
        <div className="space-y-7">
        <div>
          <div className="w-8 h-[2px] mb-4 rounded-full" style={{ background: info.accent }} />
          <h2 className="font-display text-[2.8rem] leading-[1] text-text-primary">
            {info.title}
          </h2>
          <p className="text-sm text-text-secondary mt-3 leading-relaxed max-w-lg">{info.sub}</p>
        </div>

        <div className="space-y-3">
          <textarea
            value={description}
            onChange={e => { setDescription(e.target.value); if (error) onClearError() }}
            placeholder={persona ? placeholders[persona] : 'e.g. A ride-sharing app with real-time driver tracking and payment processing…'}
            rows={4}
            className="w-full bg-card border border-border rounded-lg px-4 py-3 text-sm text-text-primary placeholder:text-text-muted outline-none resize-none transition-colors leading-relaxed"
            style={{ fontFamily: 'inherit' }}
            onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) fireDesign(description) }}
          />
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-[11px] text-text-muted font-mono tracking-widest">⌘ + ENTER TO GENERATE</p>
            <motion.button
              onClick={() => fireDesign(description)}
              disabled={!description.trim() || loading}
              whileHover={!description.trim() || loading ? {} : { scale: 1.03 }}
              whileTap={!description.trim() || loading ? {} : { scale: 0.97 }}
              className={cn(
                'flex items-center gap-2 px-5 py-2.5 rounded font-display tracking-[0.12em] text-sm text-white transition-all',
                !description.trim() || loading ? 'opacity-40 cursor-not-allowed' : ''
              )}
              style={{
                background: !description.trim() || loading ? 'var(--text-muted)' : info.accent,
              }}
            >
              {loading && <Loader2 size={13} className="animate-spin" />}
              {loading ? 'ARCHITECTING...' : 'ARCHITECT SCHEMA'}
            </motion.button>
          </div>
        </div>

        {hints.length > 0 && (
          <div className="space-y-2">
            <p className="text-[9px] font-mono text-text-muted uppercase tracking-[0.25em]">Suggested for you</p>
            <div className="flex flex-col gap-1.5">
              {hints.map(h => (
                <motion.button
                  key={h}
                  onClick={() => { setDescription(h.replace(/^[^\s]+\s/, '')); onClearError() }}
                  disabled={loading}
                  whileHover={{ x: 4 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                  className="text-left text-sm px-4 py-3 rounded-xl border border-border bg-card hover:bg-hover text-text-secondary hover:text-text-primary transition-colors disabled:opacity-50 flex items-center gap-3 group"
                >
                  <span className="w-1 h-4 rounded-full shrink-0 opacity-50 group-hover:opacity-100 transition-opacity"
                    style={{ background: info.accent }} />
                  {h}
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {!hints.length && (
          <div>
            <p className="text-[9px] font-mono text-text-muted uppercase tracking-[0.25em] mb-3">Quick Start</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DESIGN_EXAMPLES.map(ex => (
                <motion.button
                  key={ex.label}
                  onClick={() => { setDescription(ex.prompt); onClearError() }}
                  disabled={loading}
                  whileHover={{ y: -2, scale: 1.02 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                  className="text-xs text-left px-3 py-2.5 rounded-xl border border-border bg-card hover:bg-hover hover:border-[var(--acc-a)] text-text-secondary hover:text-text-primary transition-all disabled:opacity-50"
                >
                  {ex.label}
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {error && <FunErrorCard onRetry={onClearError} accent={info.accent} />}
        </div>
        {/* 3D Preview Panel — visible only on large screens */}
        <div className="hidden lg:block sticky top-24 h-[540px] rounded-2xl overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, var(--surface) 0%, var(--card) 100%)',
            border: '1px solid var(--border-color)',
            boxShadow: '0 24px 72px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.04)',
          }}>
          <Design3DPreview />
        </div>
        </div>
      </div>
    </div>
  )
}

// ─── Analyze Mode ─────────────────────────────────────────────────────────────
function AnalyzeMode({
  ddl, setDdl, dialect, setDialect, targetNF, setTargetNF,
  onRun, loading, steps, error, onClearError, persona,
}: {
  ddl: string; setDdl: (v: string) => void;
  dialect: string; setDialect: (v: string) => void;
  targetNF: string; setTargetNF: (v: string) => void;
  onRun: () => void; loading: boolean;
  steps: AnalysisStep[]; error: string | null; onClearError: () => void;
  persona: UserPersona;
}) {
  return (
    <div className="relative min-h-screen">
      <AppBackground />
      <div className="relative z-10 max-w-[1120px] mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10 lg:gap-14 items-start">
        <div className="space-y-7">
        <div>
          <div className="w-8 h-[2px] mb-4 rounded-full" style={{ background: 'var(--acc-c)' }} />
          <h2 className="font-display text-[2.8rem] leading-[1] text-text-primary">
            Schema Audit
          </h2>
          <p className="text-sm text-text-secondary mt-3 leading-relaxed max-w-lg">
            {persona === 'senior'
              ? 'Paste your production DDL — full audit: normalization gaps, concurrency risks, migration scripts, and rollback.'
              : 'Paste your CREATE TABLE statements. Get normalization analysis, FD detection, and migration scripts.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[9px] font-mono text-text-muted uppercase tracking-[0.25em]">Load demo:</span>
          {Object.entries(DEMO_SCHEMAS).map(([key, val]) => (
            <motion.button
              key={key}
              onClick={() => setDdl(val.ddl)}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              className="text-xs px-2.5 py-1 rounded border border-border bg-surface hover:bg-hover text-text-secondary hover:text-text-primary transition-colors"
            >
              {val.label}
            </motion.button>
          ))}
        </div>

        <div className="rounded-xl overflow-hidden border border-border focus-within:border-[var(--acc-c)] transition-colors"
          style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.2)' }}>
          <div className="flex items-center gap-2 px-4 py-2 bg-surface border-b border-border">
            <div className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/60" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/60" />
            </div>
            <span className="ml-2 text-[10px] text-text-muted font-mono tracking-[0.2em]">schema.sql</span>
          </div>
          <textarea
            value={ddl}
            onChange={e => setDdl(e.target.value)}
            placeholder={`CREATE TABLE users (\n  user_id SERIAL PRIMARY KEY,\n  email VARCHAR(255) UNIQUE NOT NULL,\n  ...\n);`}
            rows={10}
            className="w-full font-mono text-xs bg-canvas text-text-primary px-4 py-3 resize-y outline-none leading-relaxed placeholder:text-text-muted"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-[9px] font-mono text-text-muted uppercase tracking-[0.2em]">Dialect</label>
            <select value={dialect} onChange={e => setDialect(e.target.value)}
              className="text-xs bg-card border border-border rounded px-2.5 py-1.5 text-text-primary outline-none focus:border-[var(--acc-c)] transition-colors">
              <option value="postgresql">PostgreSQL</option>
              <option value="mysql">MySQL</option>
              <option value="sqlite">SQLite</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[9px] font-mono text-text-muted uppercase tracking-[0.2em]">Target</label>
            <select value={targetNF} onChange={e => setTargetNF(e.target.value)}
              className="text-xs bg-card border border-border rounded px-2.5 py-1.5 text-text-primary outline-none focus:border-[var(--acc-c)] transition-colors">
              <option value="BCNF">BCNF</option>
              <option value="3NF">3NF</option>
              <option value="2NF">2NF</option>
            </select>
          </div>
          <div className="ml-auto">
            <motion.button
              onClick={onRun}
              disabled={!ddl.trim() || loading}
              whileHover={!ddl.trim() || loading ? {} : { scale: 1.03 }}
              whileTap={!ddl.trim() || loading ? {} : { scale: 0.97 }}
              className={cn(
                'flex items-center gap-2 px-5 py-2.5 rounded font-display tracking-[0.12em] text-sm text-white transition-all',
                !ddl.trim() || loading ? 'opacity-40 cursor-not-allowed' : ''
              )}
              style={{
                background: !ddl.trim() || loading ? 'var(--text-muted)' : 'var(--acc-c)',
              }}
            >
              {loading ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
              {loading ? 'ANALYZING...' : 'RUN AUDIT'}
            </motion.button>
          </div>
        </div>

        {loading && <AnalysisStepsComponent steps={steps} />}
        {error && <FunErrorCard onRetry={onClearError} accent="var(--acc-c)" />}
        </div>
        {/* 3D Analysis Pipeline — visible only on large screens */}
        <div className="hidden lg:block sticky top-24 h-[520px] rounded-2xl overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, var(--surface) 0%, var(--card) 100%)',
            border: '1px solid var(--border-color)',
            boxShadow: '0 24px 72px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.04)',
          }}>
          <Analyze3DVisual />
        </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function Home() {
  const [mode, setMode] = useState<AppMode>('landing')
  const [persona, setPersona] = useState<UserPersona>(null)
  const personaRef = useRef<UserPersona>(null)
  const [isDark, setIsDark] = useState(true)

  const [designLoading, setDesignLoading] = useState(false)
  const [designError,   setDesignError]   = useState<string | null>(null)
  const [designResult,  setDesignResult]  = useState<GuidedDesignResult | null>(null)

  const [ddl,           setDdl]           = useState('')
  const [dialect,       setDialect]       = useState('postgresql')
  const [targetNF,      setTargetNF]      = useState('BCNF')
  const [analyzeLoading,setAnalyzeLoading]= useState(false)
  const [analyzeError,  setAnalyzeError]  = useState<string | null>(null)
  const [analyzeResult, setAnalyzeResult] = useState<AnalysisResult | null>(null)
  const [steps,         setSteps]         = useState<AnalysisStep[]>(ANALYSIS_STEPS)

  useEffect(() => {
    const saved = localStorage.getItem('normbase-theme') || 'dark'
    document.documentElement.classList.toggle('dark', saved === 'dark')
    setIsDark(saved === 'dark')
  }, [])

  useEffect(() => {
    const handle = async (e: Event) => {
      const prompt = (e as CustomEvent).detail as string
      if (!prompt) return
      setDesignLoading(true)
      setDesignError(null)
      setDesignResult(null)
      try {
        const result = await guidedDesign(prompt, undefined, personaRef.current)
        setDesignResult(result)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        setDesignError(msg || 'Something went wrong')
      } finally {
        setDesignLoading(false)
      }
    }
    window.addEventListener('normbase:design', handle)
    return () => window.removeEventListener('normbase:design', handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleTheme = () => {
    const d = !isDark
    setIsDark(d)
    document.documentElement.classList.toggle('dark', d)
    localStorage.setItem('normbase-theme', d ? 'dark' : 'light')
  }

  const tickStep = useCallback((index: number) => {
    setSteps(prev => prev.map((s, i) => i === index ? { ...s, status: 'running' } : s))
    return new Promise<void>(resolve => setTimeout(() => {
      setSteps(prev => prev.map((s, i) => i === index ? { ...s, status: 'done' } : s))
      resolve()
    }, 400 + Math.random() * 300))
  }, [])

  const runAnalysis = useCallback(async () => {
    if (!ddl.trim() || analyzeLoading) return
    setAnalyzeLoading(true)
    setAnalyzeError(null)
    setAnalyzeResult(null)
    setSteps(ANALYSIS_STEPS.map(s => ({ ...s, status: 'pending' })))
    try {
      const analysisPromise = analyzeInstant({ ddl, dialect, target_normal_form: targetNF })
      for (let i = 0; i < ANALYSIS_STEPS.length - 1; i++) await tickStep(i)
      const result = await analysisPromise
      setSteps(ANALYSIS_STEPS.map(s => ({ ...s, status: 'done' })))
      setAnalyzeResult(result)
    } catch (err) {
      setSteps(prev => prev.map(s => s.status === 'running' ? { ...s, status: 'error' } : s))
      setAnalyzeError(err instanceof Error ? err.message : String(err))
    } finally {
      setAnalyzeLoading(false)
    }
  }, [ddl, dialect, targetNF, analyzeLoading, tickStep])

  const resetAll = () => {
    setDesignResult(null); setDesignError(null)
    setAnalyzeResult(null); setAnalyzeError(null)
    setSteps(ANALYSIS_STEPS.map(s => ({ ...s, status: 'pending' })))
  }

  const handlePersonaAndMode = (p: UserPersona, m: AppMode) => {
    personaRef.current = p
    setPersona(p)
    setMode(m)
    resetAll()
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar
        mode={mode}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onLogoClick={() => { setMode('landing'); resetAll() }}
        persona={persona}
        onTheory={() => setMode('theory')}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">

          {mode === 'landing' && (
            <motion.div key="landing"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}>
              <LandingPage onSelectPersonaAndMode={handlePersonaAndMode} />
            </motion.div>
          )}

          {mode === 'design' && (
            <motion.div key="design"
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.25 }}>
              {persona === 'student' ? (
                <div className="max-w-7xl mx-auto px-4 py-8">
                  <ScratchBuilder />
                </div>
              ) : !designResult ? (
                <DesignMode
                  loading={designLoading}
                  error={designError}
                  onClearError={() => setDesignError(null)}
                  persona={persona}
                />
              ) : (
                <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
                  <motion.button
                    onClick={() => setDesignResult(null)}
                    whileHover={{ x: -3 }}
                    className="flex items-center gap-1.5 text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors uppercase tracking-[0.2em]"
                  >
                    <RotateCcw size={11} /> NEW DESIGN
                  </motion.button>
                  <GuidedDesignWizard result={designResult} persona={persona} />
                </div>
              )}
            </motion.div>
          )}

          {mode === 'analyze' && (
            <motion.div key="analyze"
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.25 }}>
              {!analyzeResult ? (
                <AnalyzeMode
                  ddl={ddl} setDdl={setDdl}
                  dialect={dialect} setDialect={setDialect}
                  targetNF={targetNF} setTargetNF={setTargetNF}
                  onRun={runAnalysis} loading={analyzeLoading}
                  steps={steps} error={analyzeError}
                  onClearError={() => setAnalyzeError(null)}
                  persona={persona}
                />
              ) : (
                <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
                  <div className="flex items-center justify-between gap-3">
                    <motion.button
                      onClick={() => setAnalyzeResult(null)}
                      whileHover={{ x: -3 }}
                      className="flex items-center gap-1.5 text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors uppercase tracking-[0.2em]"
                    >
                      <RotateCcw size={11} /> NEW ANALYSIS
                    </motion.button>
                    <span className="text-[10px] font-mono text-text-muted tracking-widest">
                      {analyzeResult?.original_tables?.length} TABLE(S) ANALYZED
                    </span>
                  </div>
                  <ResultsDashboard result={analyzeResult} />
                </div>
              )}
            </motion.div>
          )}

          {mode === 'theory' && (
            <motion.div key="theory"
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.25 }}>
              <DBMSTheory />
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, rgba(139,92,246,0.03) 0%, rgba(34,211,238,0.02) 100%)',
        }}>
        <div className="max-w-7xl mx-auto px-4 py-5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div
              className="w-5 h-5 rounded flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, var(--acc-a), var(--acc-c))' }}
            >
              <span className="font-display text-[7px] font-black text-white">NB</span>
            </div>
            <span className="font-display text-sm tracking-[0.22em] text-text-muted">NORMBASE</span>
          </div>
          <span className="text-[9px] font-mono text-text-muted tracking-[0.28em] uppercase">
            Design · Analyze · Learn
          </span>
        </div>
      </footer>

      {/* Global loading overlay */}
      <AnimatePresence>
        {designLoading && <LoadingOverlay message="Architecting Schema" />}
      </AnimatePresence>
    </div>
  )
}
