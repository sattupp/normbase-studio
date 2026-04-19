'use client'

import { useState, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Trash2, Edit3, X, Check,
  Table2, Lightbulb, ArrowRight, Database, Key,
  Link2, Clock, Shield, Copy, Target,
  CheckCircle2, AlertTriangle, Info, HelpCircle,
  Pencil
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DesignEntity, DesignRelationship } from '@/lib/types'
import LiveIntelligencePanel from '@/components/live-intelligence-panel'

// ─── Types ────────────────────────────────────────────────────────────────────

interface ScratchColumn {
  id: string
  name: string
  type: string
  constraints: string
  note: string
}

interface ScratchTable {
  id: string
  name: string
  icon: string
  columns: ScratchColumn[]
}

// ─── Goal Inference ────────────────────────────────────────────────────────────

interface ExpectedTable {
  name: string          // canonical name used in hints
  aliases: string[]     // accepted alternatives the user might type
  why: string           // why this table is needed
  mustHaveCols?: string[] // columns that should exist in this table
}

interface GoalContext {
  raw: string           // original description
  domain: string        // inferred label e.g. "Library System"
  emoji: string
  expectedTables: ExpectedTable[]
  domainTips: string[]  // domain-specific advice after all tables exist
}

const GOAL_LIBRARY: GoalContext = {
  raw: '',
  domain: 'Library Management System',
  emoji: '📚',
  expectedTables: [
    { name: 'books', aliases: ['book', 'catalog', 'catalogue', 'publication', 'title'], why: 'Master catalog: title, ISBN, publisher, edition, language, and total copies in collection', mustHaveCols: ['isbn', 'title'] },
    { name: 'authors', aliases: ['author', 'writer', 'creator'], why: 'Author profiles — books can have multiple authors (M:N via a book_authors junction)' },
    { name: 'members', aliases: ['member', 'user', 'users', 'patron', 'reader', 'borrower'], why: 'Library card holders: membership type, card number, expiry date, and borrowing limit' },
    { name: 'book_copies', aliases: ['copy', 'copies', 'inventory', 'stock', 'physical'], why: 'Physical copies of each book — each has a unique barcode, condition, and shelf location', mustHaveCols: ['barcode'] },
    { name: 'borrowings', aliases: ['borrow', 'loan', 'loans', 'checkouts', 'checkout', 'lending', 'issue', 'issues'], why: 'Active and historical loans: which member borrowed which physical copy, issued by which librarian', mustHaveCols: ['due_date', 'returned_at'] },
    { name: 'reservations', aliases: ['reservation', 'hold', 'holds', 'queue', 'waitlist', 'request'], why: 'Members reserve a book when all copies are checked out — queue position and expiry needed' },
    { name: 'fines', aliases: ['fine', 'penalty', 'overdue', 'fee', 'charge'], why: 'Overdue penalties per borrowing — calculated on return, with paid/waived status' },
    { name: 'librarians', aliases: ['librarian', 'staff', 'admin', 'employee', 'operator'], why: 'Staff accounts who issue books, process returns, approve waivers, and manage catalog' },
  ],
  domainTips: [
    'isbn VARCHAR(13) UNIQUE NOT NULL on books — ISBN-13 is the universal deduplication key; reject duplicates at DB level',
    'book_copies tracks physical inventory: barcode VARCHAR UNIQUE NOT NULL, condition ENUM(new/good/fair/poor/lost), shelf_location VARCHAR — a member borrows a specific copy, not an abstract book',
    'borrowings must reference copy_id (not just book_id) — you need to know which physical item left the shelf',
    'returned_at TIMESTAMPTZ (nullable) on borrowings — NULL means still checked out; fine is computed on return as MAX(0, days_overdue * daily_rate)',
    'borrowing_limit INT DEFAULT 5 on members — enforce max concurrent active borrowings at the application layer, checked before issuing',
    'Reservations: add queue_position INT and expires_at TIMESTAMPTZ — auto-expire after 48h if member does not collect; when a copy is returned, notify the next person in queue',
    'Fines: link fine to borrowing_id, store amount_due DECIMAL, paid_at TIMESTAMPTZ (nullable), waived_by BIGINT REFERENCES librarians(id) — supports partial waiver workflow',
    'Member status ENUM(active/suspended/expired) — suspended members should not be able to borrow; check at issue time',
    'Add categories and a book_categories M:N junction for genre-based browsing and search',
    'Audit trail: log every issue/return/fine event with actor (librarian_id) and timestamp — critical for dispute resolution',
  ],
}

const GOAL_IRCTC: GoalContext = {
  raw: '',
  domain: 'Railway Ticket Booking System',
  emoji: '🚂',
  expectedTables: [
    { name: 'trains', aliases: ['train', 'locomotive', 'express', 'rail', 'service'], why: 'Train master: number, name, type (express/superfast/local/rajdhani), and weekly running days bitmask', mustHaveCols: ['train_number'] },
    { name: 'stations', aliases: ['station', 'stop', 'halt', 'junction'], why: 'All railway stations: code (3-5 chars), name, city, zone, and coordinates for distance calc', mustHaveCols: ['station_code'] },
    { name: 'routes', aliases: ['route', 'schedule', 'stops', 'timetable', 'stop_schedule'], why: 'Junction of train × station: sequence_number, arrival_time, departure_time, distance from origin — this is the full timetable' },
    { name: 'coaches', aliases: ['coach', 'compartment', 'car', 'bogie'], why: 'Each coach in a train: coach_number, class (SL/3A/2A/1A/GN/CC), and total seat capacity' },
    { name: 'seats', aliases: ['seat', 'berth', 'berths'], why: 'Individual berths: coach_id, seat_number, berth_type (lower/middle/upper/side-lower/side-upper/window)', mustHaveCols: ['seat_number', 'berth_type'] },
    { name: 'passengers', aliases: ['passenger', 'user', 'users', 'traveler', 'customer', 'account'], why: 'Traveller profiles with aadhaar_ref, age (for concession eligibility), gender, and contact details' },
    { name: 'bookings', aliases: ['booking', 'ticket', 'reservation', 'pnr', 'journey'], why: 'One booking per passenger per train per journey date — generates PNR, tracks status (confirmed/RAC/WL/cancelled)', mustHaveCols: ['pnr', 'status', 'journey_date'] },
    { name: 'seat_availability', aliases: ['availability', 'quota', 'inventory', 'capacity'], why: 'Denormalized hot table: (train_id, journey_date, coach_class, quota) → confirmed_count, rac_count, wl_count, total_seats — locked on every booking' },
    { name: 'payments', aliases: ['payment', 'transaction', 'charge'], why: 'Payment per booking: gateway_ref UNIQUE, amount, status (pending/captured/failed/refunded), and refund_amount', mustHaveCols: ['gateway_ref', 'amount'] },
    { name: 'cancellations', aliases: ['cancellation', 'cancel', 'refund_request', 'cancellation_request'], why: 'Cancellation record: who cancelled, when, refund amount per slab policy, and processing status' },
  ],
  domainTips: [
    'PNR must be UNIQUE NOT NULL — 10-digit alphanumeric generated at booking time; the primary reference for passengers and staff',
    'seat_availability is the concurrency bottleneck — use SELECT ... FOR UPDATE on the (train_id, journey_date, coach_class, quota) row to prevent double-booking under concurrent load',
    'Store journey_date DATE on bookings — same train_id runs every day; (train_id, journey_date) together identify one specific run; never confuse train with journey',
    'Waitlist auto-promotion: when a confirmed booking is cancelled, a background job must promote the top WL booking to confirmed/RAC and trigger payment capture + notification',
    'RAC (Reservation Against Cancellation): two RAC passengers share a side-lower berth — model with rac_position INT (1 or 2) on the booking; one passenger gets the full berth if the other cancels',
    'Cancellation refund slabs: >48h before departure = 75% refund, 12–48h = 50%, <12h = 25%, after departure = 0% — store the policy_snapshot JSONB at booking time so future policy changes do not affect historical refunds',
    'Payment idempotency: gateway_ref UNIQUE NOT NULL on payments — retries from the payment gateway must not create duplicate charges; check existence before inserting',
    'Quota system: seats are partitioned into general/ladies/tatkal/emergency/foreign-tourist quotas — seat_availability must include quota VARCHAR in its composite key',
    'Notifications table: booking_id, channel ENUM(sms/email/push), event_type ENUM(confirmed/chart_prepared/departure_reminder/cancellation), sent_at TIMESTAMPTZ — decouple notifications from the booking transaction',
    'Admin operations: train master CRUD, route management, quota configuration, chart preparation (final seat assignment 4h before departure), and a manual refund approval workflow',
  ],
}

const GOAL_ECOMMERCE: GoalContext = {
  raw: '',
  domain: 'E-Commerce Platform',
  emoji: '🛒',
  expectedTables: [
    { name: 'customers', aliases: ['customer', 'user', 'users', 'buyer', 'account', 'shopper'], why: 'Customer profiles: email, hashed password, phone, and default shipping address' },
    { name: 'products', aliases: ['product', 'item', 'items', 'catalog', 'listing', 'sku'], why: 'Product catalog: name, description, price, stock_quantity, SKU, and category', mustHaveCols: ['price', 'stock_quantity', 'sku'] },
    { name: 'orders', aliases: ['order', 'purchase', 'transaction', 'checkout'], why: 'One order per checkout session: customer, total amount, status, and shipping address snapshot' },
    { name: 'order_items', aliases: ['order_item', 'cart_item', 'line_item', 'orderitem', 'basket_item'], why: 'Line items (M:N between orders and products): quantity, unit_price_at_purchase — price is frozen at checkout time' },
    { name: 'categories', aliases: ['category', 'department', 'genre', 'section'], why: 'Product taxonomy — supports self-referencing parent_id for nested categories (Electronics > Phones)' },
  ],
  domainTips: [
    'sku VARCHAR(100) UNIQUE NOT NULL on products — SKU is the warehouse deduplication key; use CHECK (sku ~ \'^[A-Z0-9-]+$\') to enforce format',
    'version INT DEFAULT 0 on products for optimistic locking — when decrementing stock: UPDATE products SET stock = stock - 1, version = version + 1 WHERE id = $id AND version = $expected AND stock > 0; zero rows updated = conflict, retry',
    'price_at_purchase DECIMAL(10,2) on order_items is mandatory — product prices change; the order record is a legal receipt and must be immutable after placement',
    'status on orders follows a state machine: pending → payment_confirmed → processing → shipped → delivered | cancelled | refunded — add a order_status_history table for audit trail',
    'Add a cart / cart_items table separate from orders — a cart is ephemeral and abandoned; an order is committed and permanent',
    'Addresses: extract to a customer_addresses table with is_default BOOLEAN — customers may have multiple saved addresses',
    'Add a reviews table (customer_id, product_id, rating, body, verified_purchase BOOLEAN) with UNIQUE(customer_id, product_id) to prevent duplicate reviews',
    'Payment: store payment_intent_id (Stripe/Razorpay ref) UNIQUE NOT NULL — retry-safe idempotency at the gateway level',
  ],
}

const GOAL_SCHOOL: GoalContext = {
  raw: '',
  domain: 'School / University',
  emoji: '🎓',
  expectedTables: [
    { name: 'students', aliases: ['student', 'learner', 'pupil', 'user', 'users'], why: 'Student profiles: roll number, name, date of birth, department, and current semester' },
    { name: 'courses', aliases: ['course', 'subject', 'class', 'module', 'paper'], why: 'Course catalog: code, title, credit hours, department, and max enrollment cap', mustHaveCols: ['code'] },
    { name: 'teachers', aliases: ['teacher', 'instructor', 'professor', 'faculty', 'staff'], why: 'Faculty profiles: employee_id, specialization, department, and contact' },
    { name: 'enrollments', aliases: ['enrollment', 'registration', 'enrolment', 'signup', 'registration'], why: 'M:N junction: student × course per semester — stores grade (nullable until term ends) and attendance %' },
    { name: 'departments', aliases: ['department', 'dept', 'division', 'school', 'faculty_dept'], why: 'Academic departments that own courses and house faculty — courses and teachers reference this' },
  ],
  domainTips: [
    'code VARCHAR(20) UNIQUE NOT NULL on courses — e.g. CS-301, MATH-201; combine with semester for the full composite key',
    'grade VARCHAR(2) (nullable) on enrollments — NULL until the term ends; add grade_points DECIMAL(3,1) for GPA calculation',
    'semester VARCHAR(20) on enrollments is essential — students can re-take a course across semesters; (student_id, course_id, semester) should be UNIQUE',
    'Enforce enrollment capacity: CHECK that current enrollment count < courses.max_seats before inserting — use a trigger or application-level lock',
    'Attendance: add an attendance table (student_id, course_id, date, status ENUM(present/absent/late)) rather than a single percentage column — enables detailed reports',
    'Add an exam_results table separate from enrollments for granular exam tracking (mid-term, final, practical) before computing the final grade',
    'Timetable: a schedule table (course_id, teacher_id, room_id, day_of_week, start_time, end_time) catches room/time conflicts at the DB level with a UNIQUE constraint',
  ],
}

const GOAL_HOSPITAL: GoalContext = {
  raw: '',
  domain: 'Hospital Management System',
  emoji: '🏥',
  expectedTables: [
    { name: 'patients', aliases: ['patient', 'user', 'users'], why: 'Patient master record: mrn (medical record number), name, DOB, blood_group, emergency contact, and insurance details', mustHaveCols: ['mrn'] },
    { name: 'doctors', aliases: ['doctor', 'physician', 'staff', 'provider', 'consultant'], why: 'Doctor profiles: license_number, specialization, department, consultation_fee, and available hours', mustHaveCols: ['license_number'] },
    { name: 'departments', aliases: ['department', 'dept', 'ward', 'unit', 'specialty'], why: 'Hospital departments (Cardiology, Ortho, ICU) — doctors and rooms belong to departments' },
    { name: 'appointments', aliases: ['appointment', 'visit', 'booking', 'slot', 'consultation'], why: 'Scheduled slot between patient and doctor: date, time slot, status, and type (in-person/teleconsult)', mustHaveCols: ['scheduled_at', 'status'] },
    { name: 'medical_records', aliases: ['record', 'records', 'emr', 'ehr', 'history', 'notes'], why: 'Clinical notes per visit: diagnosis codes (ICD-10), symptoms, doctor observations, and follow-up instructions' },
    { name: 'prescriptions', aliases: ['prescription', 'rx', 'medicine', 'medication'], why: 'Medications prescribed per visit: drug name, dosage, frequency, duration, and refill flag' },
  ],
  domainTips: [
    'mrn VARCHAR(20) UNIQUE NOT NULL on patients — Medical Record Number is the universal patient identifier across departments and visits; generate with a hospital-specific prefix',
    'license_number VARCHAR(50) UNIQUE NOT NULL on doctors — validates against medical council registry; add expiry_date for license renewal tracking',
    'scheduled_at TIMESTAMPTZ + duration_minutes INT on appointments — prevents double-booking; enforce with EXCLUDE USING gist in PostgreSQL for time-range overlap detection',
    'status state machine on appointments: pending → confirmed → in_progress → completed | cancelled | no_show — add cancelled_reason VARCHAR for audit',
    'Medical records must be immutable after sign-off — add signed_at TIMESTAMPTZ and signed_by BIGINT REFERENCES doctors(id); never allow UPDATE after signing',
    'Prescription safety: add drug_name VARCHAR, dosage VARCHAR, frequency VARCHAR, duration_days INT, and a substitution_allowed BOOLEAN — drug interaction checks happen at the application layer',
    'Billing: add a bills table per appointment with itemized charges (consultation fee, procedures, tests) — link to insurance_claims for cashless processing',
    'Room / bed management: rooms table with (department_id, room_number, bed_count, type ENUM(general/ICU/private)) and an admissions table for inpatient tracking',
  ],
}

const GOAL_BLOG: GoalContext = {
  raw: '',
  domain: 'Blog / CMS',
  emoji: '✍️',
  expectedTables: [
    { name: 'users', aliases: ['user', 'author', 'admin', 'member'], why: 'Author accounts who write and manage content' },
    { name: 'posts', aliases: ['post', 'article', 'content', 'blog'], why: 'Blog posts with title, body, and publish status', mustHaveCols: ['slug', 'status'] },
    { name: 'comments', aliases: ['comment', 'reply', 'response'], why: 'Reader comments attached to a post' },
  ],
  domainTips: [
    'Add slug VARCHAR(255) UNIQUE NOT NULL to posts — URL-friendly identifier',
    'Add status VARCHAR(20) DEFAULT \'draft\' to posts (draft → published → archived)',
    'Add published_at TIMESTAMPTZ (nullable) — NULL until the post is published',
  ],
}

const GOAL_BANKING: GoalContext = {
  raw: '',
  domain: 'Banking / Fintech',
  emoji: '🏦',
  expectedTables: [
    { name: 'customers', aliases: ['customer', 'user', 'users', 'account_holder', 'client'], why: 'Bank customer profiles: KYC fields (PAN, Aadhaar ref), address, risk category, and KYC status' },
    { name: 'accounts', aliases: ['account', 'wallet', 'savings', 'ledger', 'bank_account'], why: 'Bank accounts: account_number, type (savings/current/loan), balance, currency, and status', mustHaveCols: ['balance', 'account_number'] },
    { name: 'transactions', aliases: ['transaction', 'transfer', 'payment', 'ledger_entry', 'txn'], why: 'Immutable append-only ledger — never UPDATE or DELETE rows; only INSERT', mustHaveCols: ['amount', 'type', 'reference_id'] },
    { name: 'beneficiaries', aliases: ['beneficiary', 'payee', 'recipient', 'contact'], why: 'Saved payee list per customer: account number, IFSC, nick name — verified before first transfer' },
  ],
  domainTips: [
    'NEVER update balance directly with SET balance = balance - amount — two concurrent transactions will race and corrupt the ledger. Always INSERT a transaction row and recompute balance as SUM of all debit/credit entries',
    'version INT DEFAULT 0 on accounts for optimistic locking — UPDATE accounts SET version = version + 1 WHERE id = $id AND version = $expected; zero rows = conflict, abort and retry',
    'reference_id VARCHAR UNIQUE NOT NULL on transactions — idempotency key from the client/gateway; duplicate submissions with the same reference_id must be rejected, not double-processed',
    'type ENUM(credit/debit) on transactions — combined with amount DECIMAL(15,4) and currency CHAR(3) for multi-currency support; never store negative amounts, use type to indicate direction',
    'Account status ENUM(active/frozen/closed) — frozen accounts reject new transactions; closed accounts are read-only; enforce at application level AND with a DB check constraint',
    'Transfers between accounts must be atomic: debit source + credit destination in a single transaction with SERIALIZABLE isolation — partial transfers are financial data corruption',
    'Add an audit_log table (entity_type, entity_id, action, actor_id, ip_address, payload JSONB, created_at) — regulatory requirement; append-only, no deletes',
    'Loan accounts need an amortization_schedule table: (account_id, installment_number, due_date, principal, interest, penalty) — generated at disbursal time',
  ],
}

const GOAL_FOOD: GoalContext = {
  raw: '',
  domain: 'Food Delivery Platform',
  emoji: '🍕',
  expectedTables: [
    { name: 'restaurants', aliases: ['restaurant', 'vendor', 'shop', 'store', 'outlet'], why: 'Restaurant profiles: name, address, lat/lng for geo-search, delivery_radius_km, avg_prep_time, and commission rate' },
    { name: 'menu_items', aliases: ['menu', 'dish', 'food', 'item', 'product', 'menu_item'], why: 'Dishes offered: name, description, price, category, veg_type, is_available, and prep_time_minutes', mustHaveCols: ['price', 'is_available'] },
    { name: 'customers', aliases: ['customer', 'user', 'users', 'consumer'], why: 'Customer profiles with saved delivery addresses, phone for OTP, and wallet balance' },
    { name: 'orders', aliases: ['order', 'delivery', 'food_order'], why: 'One order per checkout: customer, restaurant, delivery address, total, discount, and status', mustHaveCols: ['status', 'delivery_address'] },
    { name: 'order_items', aliases: ['order_item', 'cart_item', 'line_item', 'item'], why: 'Line items per order: menu_item_id, quantity, unit_price_at_order — price is locked at order time' },
    { name: 'delivery_agents', aliases: ['agent', 'rider', 'driver', 'courier', 'delivery_boy'], why: 'Delivery partner profiles: current_location, status (online/offline/on_delivery), vehicle type' },
  ],
  domainTips: [
    'status on orders follows a strict state machine: placed → restaurant_accepted → preparing → ready_for_pickup → picked_up → out_for_delivery → delivered | cancelled — add order_events table for timeline',
    'price_at_order DECIMAL on order_items is non-negotiable — restaurant can change menu prices any time; order invoice must be immutable',
    'is_available BOOLEAN on menu_items — restaurants toggle this in real time when an item runs out; reads must be fresh (avoid caching for availability checks)',
    'Delivery assignment: add an order_assignments table (order_id, agent_id, assigned_at, accepted_at, picked_up_at) — agents may reject; system re-assigns',
    'Geo-search: store restaurant lat DOUBLE PRECISION / lng DOUBLE PRECISION and use PostGIS or the Haversine formula to find restaurants within delivery radius',
    'Ratings: add separate restaurant_ratings and agent_ratings tables per order — a customer rates after delivery; UNIQUE(order_id) prevents re-rating',
    'Promo codes: add a promotions table (code UNIQUE, discount_type, value, min_order_value, usage_limit, per_user_limit, expiry) and a promo_usages table to track redemptions',
  ],
}

const GOAL_SOCIAL: GoalContext = {
  raw: '',
  domain: 'Social Network',
  emoji: '🤝',
  expectedTables: [
    { name: 'users', aliases: ['user', 'member', 'profile', 'account'], why: 'User profiles with username and bio' },
    { name: 'posts', aliases: ['post', 'tweet', 'status', 'update'], why: 'User-generated content — text, images, links' },
    { name: 'follows', aliases: ['follow', 'friendship', 'connection', 'subscriber'], why: 'Self-referencing M:N — user follows user' },
    { name: 'likes', aliases: ['like', 'reaction', 'upvote'], why: 'Junction: user liked a post (with timestamp)' },
  ],
  domainTips: [
    'Add username VARCHAR(50) UNIQUE NOT NULL to users',
    'follows is a self-join: follower_id and following_id both reference users(id)',
    'Add a UNIQUE(user_id, post_id) composite key to likes to prevent double-likes',
    'Add media_url TEXT (nullable) to posts for optional image/video',
  ],
}

const GOAL_GENERIC: GoalContext = {
  raw: '',
  domain: 'Custom System',
  emoji: '⚙️',
  expectedTables: [],
  domainTips: [
    'Start with your core entity — the main "thing" your system manages (e.g. for a ticket tracker: tickets; for a CRM: contacts)',
    'Add a users table early — most systems need authentication; store password_hash VARCHAR (never plaintext), email UNIQUE NOT NULL, and role ENUM',
    'Connect tables with foreign keys: child.parent_id BIGINT NOT NULL REFERENCES parent(id) — this enforces referential integrity at the database level, not just in application code',
    'Add created_at TIMESTAMPTZ DEFAULT now() and updated_at TIMESTAMPTZ DEFAULT now() to every table — non-negotiable for debugging, compliance, and data pipeline ingestion',
    'If a column stores money or quantity that multiple users can change concurrently, add version INT DEFAULT 0 and use optimistic locking to prevent lost updates',
    'Use BIGSERIAL (not INT) for primary keys — you will be glad you did at 2 billion rows',
    'Natural business keys (email, username, order_number, PNR) should carry a UNIQUE NOT NULL constraint — prevents duplicates even under concurrent inserts',
  ],
}

const DOMAIN_PRESETS = [
  { label: '📚 Library', hint: 'Library system with books, members, copies, and borrowings', context: GOAL_LIBRARY },
  { label: '🚂 Railway / IRCTC', hint: 'Train ticket booking with PNR, seats, waitlist, and cancellations', context: GOAL_IRCTC },
  { label: '🛒 E-Commerce', hint: 'Online shop with products, orders, cart, and payments', context: GOAL_ECOMMERCE },
  { label: '🎓 School', hint: 'School with students, courses, teachers, and enrollments', context: GOAL_SCHOOL },
  { label: '🏥 Hospital', hint: 'Hospital with patients, doctors, appointments, and records', context: GOAL_HOSPITAL },
  { label: '✍️ Blog', hint: 'Blog platform with posts, users, and comments', context: GOAL_BLOG },
  { label: '🏦 Banking', hint: 'Bank with accounts, ledger transactions, and transfers', context: GOAL_BANKING },
  { label: '🍕 Food Delivery', hint: 'Food app with restaurants, menu, orders, and riders', context: GOAL_FOOD },
  { label: '🤝 Social', hint: 'Social network with users, posts, follows, and likes', context: GOAL_SOCIAL },
]

function inferGoalContext(description: string): GoalContext {
  const d = description.toLowerCase()

  if (/(irctc|train|railway|rail|pnr|berth|railwayreservation|ticket.?booking|seat.?reservation)/i.test(d)) return { ...GOAL_IRCTC, raw: description }
  if (/(library|librari|book\s|borrow|lending|isbn|librarian)/i.test(d)) return { ...GOAL_LIBRARY, raw: description }
  if (/(e.?commerce|ecommerce|shop|store|cart|checkout|product|sku|vendor.?marketplace|marketplace)/i.test(d)) return { ...GOAL_ECOMMERCE, raw: description }
  if (/(school|university|college|course|student|faculty|enrollment|enrolment|grade|classroom|edtech)/i.test(d)) return { ...GOAL_SCHOOL, raw: description }
  if (/(hospital|clinic|patient|doctor|physician|appointment|medical|healthcare|emr|ehr)/i.test(d)) return { ...GOAL_HOSPITAL, raw: description }
  if (/(blog|cms|article|content.?management|author|publish|wordpress)/i.test(d)) return { ...GOAL_BLOG, raw: description }
  if (/(bank|fintech|account|transaction|transfer|balance|wallet|ledger|payment.?gateway|neobank)/i.test(d)) return { ...GOAL_BANKING, raw: description }
  if (/(food|restaurant|delivery|menu|dish|swiggy|zomato|uber.?eat|food.?delivery)/i.test(d)) return { ...GOAL_FOOD, raw: description }
  if (/(social|network|follow|tweet|post|like|friend|profile|instagram|twitter|feed)/i.test(d)) return { ...GOAL_SOCIAL, raw: description }

  return { ...GOAL_GENERIC, raw: description }
}

// ─── Goal-aware Hint Engine ────────────────────────────────────────────────────

interface Hint {
  level: 'goal' | 'info' | 'warn' | 'success'
  icon: React.ReactNode
  title: string
  body: string
  action?: { label: string; tableName?: string }
  progress?: { done: number; total: number }
}

function tablePresent(tables: ScratchTable[], expected: ExpectedTable): boolean {
  return tables.some(t => {
    const n = t.name.toLowerCase()
    return n === expected.name.toLowerCase() ||
      expected.aliases.some(a => n === a.toLowerCase() || n.startsWith(a.toLowerCase()))
  })
}

function computeHint(tables: ScratchTable[], goal: GoalContext | null): Hint {
  // ── Phase 0: no tables at all ──────────────────────────────────────────────
  if (tables.length === 0) {
    if (goal && goal.expectedTables.length > 0) {
      const first = goal.expectedTables[0]
      return {
        level: 'goal',
        icon: <Target size={14} />,
        title: `Start with the "${first.name}" table`,
        body: `You're building a ${goal.domain}. Begin by adding a "${first.name}" table — ${first.why}.`,
        progress: { done: 0, total: goal.expectedTables.length },
      }
    }
    return {
      level: 'info',
      icon: <Table2 size={14} />,
      title: 'Add your first table',
      body: 'Every database starts with entities — the "things" your system stores. Click "+ Add Table" to begin.',
    }
  }

  // ── Phase 1: Goal-specific missing tables ────────────────────────────────
  if (goal && goal.expectedTables.length > 0) {
    const missing = goal.expectedTables.filter(e => !tablePresent(tables, e))
    const done = goal.expectedTables.length - missing.length

    if (missing.length > 0) {
      const next = missing[0]
      return {
        level: 'goal',
        icon: <Target size={14} />,
        title: `Add the "${next.name}" table next`,
        body: `${goal.emoji} ${goal.domain}: ${next.why}. You have ${done}/${goal.expectedTables.length} core tables.`,
        progress: { done, total: goal.expectedTables.length },
        action: { label: `+ Add ${next.name}` },
      }
    }

    // All goal tables present — check domain-specific column hints
    for (const expected of goal.expectedTables) {
      if (!expected.mustHaveCols) continue
      const actual = tables.find(t =>
        t.name.toLowerCase() === expected.name.toLowerCase() ||
        expected.aliases.some(a => t.name.toLowerCase().startsWith(a.toLowerCase()))
      )
      if (!actual) continue
      for (const col of expected.mustHaveCols) {
        if (!actual.columns.some(c => c.name.toLowerCase().includes(col))) {
          return {
            level: 'warn',
            icon: <AlertTriangle size={14} />,
            title: `${actual.name} — missing key column: ${col}`,
            body: `For a ${goal.domain}, the "${actual.name}" table should have a "${col}" column. ${goal.domainTips.find(t => t.toLowerCase().includes(col)) ?? ''}`,
            action: { label: `Edit ${actual.name}`, tableName: actual.id },
          }
        }
      }
    }
  }

  // ── Phase 2: Schema quality checks ──────────────────────────────────────
  const noPK = tables.find(t => !t.columns.some(c => c.constraints.toLowerCase().includes('primary key')))
  if (noPK) {
    return {
      level: 'warn',
      icon: <Key size={14} />,
      title: `${noPK.name} — No primary key`,
      body: `Every table needs a primary key to uniquely identify each row. Add "id" BIGSERIAL with constraint "PRIMARY KEY". Without it, you can't reliably update or delete specific rows.`,
      action: { label: `Fix ${noPK.name}`, tableName: noPK.id },
    }
  }

  if (tables.length >= 2) {
    const hasFKs = tables.some(t =>
      t.columns.some(c => c.constraints.toLowerCase().includes('references'))
    )
    if (!hasFKs) {
      const [a, b] = tables
      return {
        level: 'warn',
        icon: <Link2 size={14} />,
        title: 'Tables are not connected yet',
        body: `You have ${tables.length} tables but no foreign keys. Add a column like "${b.name.toLowerCase()}_id BIGINT REFERENCES ${b.name}(id)" to ${a.name}. This enforces referential integrity — no orphaned rows.`,
      }
    }
  }

  const noAudit = tables.find(t => !(
    t.columns.some(c => c.name.toLowerCase().includes('created_at')) &&
    t.columns.some(c => c.name.toLowerCase().includes('updated_at'))
  ))
  if (noAudit) {
    return {
      level: 'warn',
      icon: <Clock size={14} />,
      title: `${noAudit.name} — Missing audit columns`,
      body: `Production tables need created_at and updated_at. These tell you when a record was created and last changed — essential for debugging, compliance, and data pipelines.`,
      action: { label: `Add to ${noAudit.name}`, tableName: noAudit.id },
    }
  }

  const IDENTIFIERS = ['email', 'username', 'phone', 'slug', 'sku', 'code', 'isbn']
  for (const t of tables) {
    const badCol = t.columns.find(c =>
      IDENTIFIERS.includes(c.name.toLowerCase()) &&
      !c.constraints.toLowerCase().includes('unique') &&
      !c.constraints.toLowerCase().includes('primary key')
    )
    if (badCol) {
      return {
        level: 'warn',
        icon: <Shield size={14} />,
        title: `${t.name}.${badCol.name} — No UNIQUE constraint`,
        body: `"${badCol.name}" must be UNIQUE. Without it two rows with the same value can slip in under concurrent inserts — even if your app checks first. Add "UNIQUE NOT NULL" to the constraints.`,
        action: { label: `Fix ${t.name}`, tableName: t.id },
      }
    }
  }

  const AGGREGATE = ['balance', 'quantity', 'stock', 'amount', 'total', 'inventory']
  for (const t of tables) {
    const hasAgg = t.columns.some(c => AGGREGATE.some(k => c.name.toLowerCase().includes(k)))
    const hasVersion = t.columns.some(c => c.name.toLowerCase().includes('version'))
    if (hasAgg && !hasVersion) {
      return {
        level: 'warn',
        icon: <Shield size={14} />,
        title: `${t.name} — Race condition: Lost Update`,
        body: `"${t.name}" has a mutable aggregate column but no version. Two concurrent transactions can both read and overwrite it, losing one write. Add "version INT DEFAULT 0" and use WHERE version = $old in updates.`,
        action: { label: `Add version to ${t.name}`, tableName: t.id },
      }
    }
  }

  // ── Phase 3: Domain tips (post-structure advice) ─────────────────────────
  if (goal && goal.domainTips.length > 0) {
    return {
      level: 'info',
      icon: <Lightbulb size={14} />,
      title: `${goal.emoji} ${goal.domain} tip`,
      body: goal.domainTips[0],
    }
  }

  return {
    level: 'success',
    icon: <CheckCircle2 size={14} />,
    title: 'Schema looks solid',
    body: 'Primary keys ✓  Foreign keys ✓  Audit columns ✓  No obvious race conditions. Your schema is production-ready.',
  }
}

// ─── Convert to DesignEntity[] ────────────────────────────────────────────────

function toDesignEntities(tables: ScratchTable[]): DesignEntity[] {
  return tables.map(t => {
    const hasPK = t.columns.some(c => c.constraints.toLowerCase().includes('primary key'))
    const hasFKs = t.columns.some(c => c.constraints.toLowerCase().includes('references'))
    const hasAudit = t.columns.some(c => c.name.toLowerCase().includes('created_at'))
    const hasVersion = t.columns.some(c => c.name.toLowerCase().includes('version'))
    const AGGREGATE = ['balance', 'quantity', 'stock', 'amount', 'total']
    const hasAgg = t.columns.some(c => AGGREGATE.some(k => c.name.toLowerCase().includes(k)))

    const tips: string[] = []
    if (!hasPK) tips.push('Add id BIGSERIAL PRIMARY KEY')
    if (!hasAudit) tips.push('Add created_at / updated_at')
    if (hasAgg && !hasVersion) tips.push('Add version INT DEFAULT 0')
    if (!hasFKs && tables.length > 1) tips.push('Add foreign key to link tables')

    return {
      name: t.name,
      icon: t.icon,
      description: 'User-defined table',
      columns: t.columns.map(c => ({ name: c.name, type: c.type, constraints: c.constraints, note: c.note })),
      nf_note: !hasPK ? '⚠️ No PK' : hasFKs ? '✅ BCNF' : '✅ 3NF',
      concurrency_note: (hasAgg && !hasVersion) ? '🔴 Race condition risk' : hasAgg ? '✅ Optimistic locking' : '🟢 Low risk',
      design_tip: tips[0] || 'Looks great!',
    } satisfies DesignEntity
  })
}

function toDesignRelationships(tables: ScratchTable[]): DesignRelationship[] {
  const rels: DesignRelationship[] = []
  for (const t of tables) {
    for (const col of t.columns) {
      const match = col.constraints.toLowerCase().match(/references\s+(\w+)/)
      if (match) {
        const refTable = tables.find(r => r.name.toLowerCase() === match[1].toLowerCase())
        if (refTable) rels.push({ from: t.name, to: refTable.name, type: 'N:1' as any, label: col.name })
      }
    }
  }
  return rels
}

// ─── Column types + constraint presets ────────────────────────────────────────

const COLUMN_TYPES = [
  { value: 'BIGSERIAL', label: 'BIGSERIAL (auto PK)' },
  { value: 'VARCHAR(255)', label: 'VARCHAR(255)' },
  { value: 'TEXT', label: 'TEXT' },
  { value: 'INT', label: 'INT' },
  { value: 'BIGINT', label: 'BIGINT' },
  { value: 'BOOLEAN', label: 'BOOLEAN' },
  { value: 'TIMESTAMPTZ', label: 'TIMESTAMPTZ' },
  { value: 'DECIMAL(10,2)', label: 'DECIMAL(10,2)' },
  { value: 'JSONB', label: 'JSONB' },
  { value: 'UUID', label: 'UUID' },
]

const CONSTRAINT_PRESETS = [
  'PRIMARY KEY',
  'NOT NULL',
  'UNIQUE NOT NULL',
  'UNIQUE',
  'NOT NULL DEFAULT now()',
  'DEFAULT 0',
  'DEFAULT false',
  '',
]

const TABLE_ICONS = ['📦', '👤', '🛒', '📋', '💳', '🏷️', '🗂️', '📊', '🔑', '🏪', '📬', '🎓', '🏥', '🚀', '⚙️']

function pickIcon(name: string): string {
  const n = name.toLowerCase()
  if (n.includes('user') || n.includes('customer') || n.includes('member') || n.includes('patient')) return '👤'
  if (n.includes('order') || n.includes('cart') || n.includes('basket')) return '🛒'
  if (n.includes('product') || n.includes('item') || n.includes('catalog') || n.includes('menu')) return '📦'
  if (n.includes('payment') || n.includes('invoice') || n.includes('billing') || n.includes('transaction')) return '💳'
  if (n.includes('tag') || n.includes('label') || n.includes('categor')) return '🏷️'
  if (n.includes('session') || n.includes('token') || n.includes('auth')) return '🔑'
  if (n.includes('store') || n.includes('shop') || n.includes('vendor') || n.includes('restaurant')) return '🏪'
  if (n.includes('course') || n.includes('lesson') || n.includes('grade') || n.includes('enroll')) return '🎓'
  if (n.includes('doctor') || n.includes('hospital') || n.includes('appointment')) return '🏥'
  if (n.includes('log') || n.includes('event') || n.includes('audit')) return '📊'
  if (n.includes('book') || n.includes('borrow') || n.includes('loan') || n.includes('library')) return '📚'
  if (n.includes('post') || n.includes('article') || n.includes('blog') || n.includes('comment')) return '✍️'
  if (n.includes('follow') || n.includes('like') || n.includes('friend')) return '🤝'
  if (n.includes('account') || n.includes('wallet') || n.includes('balance')) return '🏦'
  return TABLE_ICONS[Math.abs(name.charCodeAt(0) % TABLE_ICONS.length)]
}

// ─── Column Row ───────────────────────────────────────────────────────────────

function ColumnRow({ col, onChange, onDelete, isOnly }: {
  col: ScratchColumn
  onChange: (u: ScratchColumn) => void
  onDelete: () => void
  isOnly: boolean
}) {
  return (
    <div className="flex items-start gap-1.5">
      <div className="flex-1 grid grid-cols-3 gap-1">
        <input
          value={col.name}
          onChange={e => onChange({ ...col, name: e.target.value })}
          placeholder="column_name"
          className="bg-canvas border border-border rounded-md px-2 py-1.5 text-[11px] font-mono text-text-primary placeholder:text-text-muted outline-none focus:border-indigo-500/60"
        />
        <select
          value={col.type}
          onChange={e => onChange({ ...col, type: e.target.value })}
          className="bg-canvas border border-border rounded-md px-1.5 py-1.5 text-[11px] text-text-primary outline-none focus:border-indigo-500/60"
        >
          {COLUMN_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <select
          value={col.constraints}
          onChange={e => onChange({ ...col, constraints: e.target.value })}
          className="bg-canvas border border-border rounded-md px-1.5 py-1.5 text-[11px] text-text-primary outline-none focus:border-indigo-500/60"
        >
          {CONSTRAINT_PRESETS.map(c => <option key={c} value={c}>{c || '(none)'}</option>)}
          {!CONSTRAINT_PRESETS.includes(col.constraints) && (
            <option value={col.constraints}>{col.constraints}</option>
          )}
        </select>
      </div>
      <button
        onClick={onDelete}
        disabled={isOnly}
        className="mt-1.5 p-1 rounded text-text-muted hover:text-red-400 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <Trash2 size={12} />
      </button>
    </div>
  )
}

// ─── Default columns ──────────────────────────────────────────────────────────

function defaultColumns(): ScratchColumn[] {
  return [
    { id: crypto.randomUUID(), name: 'id', type: 'BIGSERIAL', constraints: 'PRIMARY KEY', note: 'surrogate key' },
    { id: crypto.randomUUID(), name: 'created_at', type: 'TIMESTAMPTZ', constraints: 'NOT NULL DEFAULT now()', note: 'audit' },
    { id: crypto.randomUUID(), name: 'updated_at', type: 'TIMESTAMPTZ', constraints: 'NOT NULL DEFAULT now()', note: 'audit' },
  ]
}

// ─── Table Form Modal ─────────────────────────────────────────────────────────

function TableForm({ initial, onSave, onClose }: {
  initial?: ScratchTable
  onSave: (t: ScratchTable) => void
  onClose: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [icon, setIcon] = useState(initial?.icon ?? '📦')
  const [columns, setColumns] = useState<ScratchColumn[]>(initial?.columns ?? defaultColumns())

  const handleSave = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    const validCols = columns.filter(c => c.name.trim())
    if (!validCols.length) return
    onSave({ id: initial?.id || crypto.randomUUID(), name: trimmed, icon: icon || pickIcon(trimmed), columns: validCols })
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <motion.div
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 10 }}
        className="w-full max-w-lg bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface/50">
          <div className="flex items-center gap-2">
            <span className="text-lg">{icon || pickIcon(name)}</span>
            <h3 className="font-bold text-sm text-text-primary">{initial ? 'Edit Table' : 'New Table'}</h3>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary transition-colors"><X size={15} /></button>
        </div>

        <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
          {/* Name */}
          <div className="flex gap-2">
            <select
              value={icon}
              onChange={e => setIcon(e.target.value)}
              className="bg-canvas border border-border rounded-lg px-2 py-2 text-sm outline-none focus:border-indigo-500/60"
            >
              {TABLE_ICONS.map(ic => <option key={ic} value={ic}>{ic}</option>)}
            </select>
            <input
              value={name}
              onChange={e => { setName(e.target.value); if (!initial) setIcon(pickIcon(e.target.value)) }}
              placeholder="table_name (e.g. orders)"
              autoFocus
              onKeyDown={e => e.key === 'Enter' && handleSave()}
              className="flex-1 bg-canvas border border-border rounded-lg px-3 py-2 text-sm font-mono text-text-primary placeholder:text-text-muted outline-none focus:border-indigo-500/60"
            />
          </div>

          {/* Column headers */}
          <div>
            <div className="grid grid-cols-3 gap-1 mb-1.5 px-0.5">
              {['Column name', 'Type', 'Constraints'].map(h => (
                <span key={h} className="text-[10px] text-text-muted font-medium">{h}</span>
              ))}
            </div>
            <div className="space-y-1.5">
              {columns.map(col => (
                <ColumnRow
                  key={col.id}
                  col={col}
                  onChange={updated => setColumns(prev => prev.map(c => c.id === col.id ? updated : c))}
                  onDelete={() => setColumns(prev => prev.filter(c => c.id !== col.id))}
                  isOnly={columns.length === 1}
                />
              ))}
            </div>
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => setColumns(prev => [...prev, { id: crypto.randomUUID(), name: '', type: 'VARCHAR(255)', constraints: 'NOT NULL', note: '' }])}
                className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-lg border border-dashed border-indigo-500/40 text-indigo-400 hover:bg-indigo-500/10 transition-colors"
              >
                <Plus size={11} /> Add column
              </button>
              <button
                onClick={() => setColumns(prev => [...prev, { id: crypto.randomUUID(), name: 'entity_id', type: 'BIGINT', constraints: 'NOT NULL REFERENCES entity(id)', note: 'foreign key' }])}
                className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-lg border border-dashed border-violet-500/40 text-violet-400 hover:bg-violet-500/10 transition-colors"
              >
                <Link2 size={11} /> FK template
              </button>
            </div>
          </div>

          <div className="flex gap-2 bg-indigo-500/8 border border-indigo-500/20 rounded-lg px-3 py-2.5">
            <Lightbulb size={12} className="text-indigo-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-text-secondary leading-snug">
              For a foreign key, set constraints to{' '}
              <code className="font-mono bg-canvas px-1 rounded">NOT NULL REFERENCES other_table(id)</code>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-surface/30">
          <button onClick={onClose} className="px-4 py-2 text-xs text-text-muted hover:text-text-primary transition-colors">Cancel</button>
          <button
            onClick={handleSave}
            disabled={!name.trim()}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all',
              name.trim()
                ? 'bg-[var(--acc-a)] hover:opacity-85 text-white'
                : 'bg-surface border border-border text-text-muted cursor-not-allowed'
            )}
          >
            <Check size={13} /> {initial ? 'Save changes' : 'Add table'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ─── Table Card ───────────────────────────────────────────────────────────────

function TableCard({ table, onEdit, onDelete }: {
  table: ScratchTable
  onEdit: () => void
  onDelete: () => void
}) {
  const hasPK = table.columns.some(c => c.constraints.toLowerCase().includes('primary key'))
  const fkCols = table.columns.filter(c => c.constraints.toLowerCase().includes('references'))
  const hasAudit = table.columns.some(c => c.name.toLowerCase().includes('created_at'))

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="bg-card border border-border rounded-xl overflow-hidden hover:border-indigo-500/40 transition-all group shadow-sm hover:shadow-md"
    >
      <div className="flex items-center justify-between px-3 py-2.5 bg-surface/60 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base shrink-0">{table.icon}</span>
          <span className="font-bold text-xs text-text-primary font-mono truncate">{table.name}</span>
          {!hasPK && <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 border border-red-500/20 shrink-0">No PK</span>}
          {fkCols.length > 0 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400 border border-violet-500/20 shrink-0">
              {fkCols.length} FK{fkCols.length > 1 ? 's' : ''}
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          <button onClick={onEdit} className="p-1.5 rounded-md text-text-muted hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors"><Edit3 size={12} /></button>
          <button onClick={onDelete} className="p-1.5 rounded-md text-text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 size={12} /></button>
        </div>
      </div>

      <div className="divide-y divide-border/50">
        {table.columns.map(col => {
          const isPK = col.constraints.toLowerCase().includes('primary key')
          const isFK = col.constraints.toLowerCase().includes('references')
          return (
            <div key={col.id} className="flex items-center gap-2 px-3 py-1.5">
              {isPK ? <Key size={10} className="text-amber-400 shrink-0" />
                : isFK ? <Link2 size={10} className="text-violet-400 shrink-0" />
                : <span className="w-2.5 h-2.5 rounded-full border border-border shrink-0" />}
              <span className={cn('text-[11px] font-mono flex-1 truncate',
                isPK ? 'text-amber-300' : isFK ? 'text-violet-300' : 'text-text-primary'
              )}>
                {col.name}
              </span>
              <span className="text-[10px] text-text-muted font-mono shrink-0">{col.type}</span>
            </div>
          )
        })}
      </div>

      <div className="flex items-center gap-1.5 px-3 py-2 border-t border-border/50 bg-surface/30">
        <span className={cn('text-[9px] px-1.5 py-0.5 rounded border',
          hasPK ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' : 'text-red-400 bg-red-500/10 border-red-500/20'
        )}>
          {hasPK ? '✓ PK' : '✗ No PK'}
        </span>
        {hasAudit && <span className="text-[9px] px-1.5 py-0.5 rounded border text-indigo-400 bg-indigo-500/10 border-indigo-500/20">✓ Audit</span>}
        <span className="ml-auto text-[10px] text-text-muted">{table.columns.length} col{table.columns.length !== 1 ? 's' : ''}</span>
      </div>
    </motion.div>
  )
}

// ─── DDL Generator ────────────────────────────────────────────────────────────

function generateDDL(tables: ScratchTable[]): string {
  return tables.map(t => {
    const cols = t.columns.map(c =>
      `  ${c.name} ${c.type}${c.constraints ? ' ' + c.constraints : ''}`
    ).join(',\n')
    return `CREATE TABLE ${t.name} (\n${cols}\n);`
  }).join('\n\n')
}

// ─── Goal Phase ───────────────────────────────────────────────────────────────

function GoalPhase({ onStart }: { onStart: (goal: string, ctx: GoalContext) => void }) {
  const [value, setValue] = useState('')
  const [inferring, setInferring] = useState(false)
  const [inferError, setInferError] = useState('')

  const submit = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || inferring) return
    setInferError('')

    const ctx = inferGoalContext(trimmed)

    // Known domain — start immediately
    if (ctx.domain !== 'Custom System') {
      onStart(trimmed, ctx)
      return
    }

    // Unknown domain — ask AI to generate a domain-specific goal context
    setInferring(true)
    try {
      const res = await fetch('/api/design/infer-goal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: trimmed }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.domain && Array.isArray(data.expectedTables)) {
          onStart(trimmed, { raw: trimmed, domain: data.domain, emoji: data.emoji || '⚙️', expectedTables: data.expectedTables, domainTips: data.domainTips || [] })
          return
        }
      }
    } catch { /* fall through to generic */ }
    setInferring(false)
    setInferError('Could not analyze — starting with general guidance')
    onStart(trimmed, { ...GOAL_GENERIC, raw: trimmed })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex flex-col items-center justify-center min-h-[70vh] px-4"
    >
      <div className="w-full max-w-xl space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[var(--acc-a)]/15 border border-[var(--acc-a)]/25 flex items-center justify-center mx-auto">
            <Database size={24} className="text-[var(--acc-a)]" />
          </div>
          <h2 className="font-display text-[2rem] tracking-wide text-text-primary">WHAT ARE YOU BUILDING?</h2>
          <p className="text-sm text-text-secondary max-w-sm mx-auto leading-relaxed">
            Describe any system in plain English. I'll generate a custom, production-level schema guide for your exact design — table by table.
          </p>
        </div>

        {/* Input */}
        <div className="space-y-3">
          <textarea
            value={value}
            onChange={e => { setValue(e.target.value); if (inferError) setInferError('') }}
            placeholder="e.g. An IRCTC-style railway booking system with waitlist, PNR, and cancellations…"
            rows={3}
            autoFocus
            onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) submit(value) }}
            className="w-full bg-card border border-border rounded-xl px-4 py-3 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-violet-500/60 resize-none transition-colors leading-relaxed"
          />
          {inferError && (
            <p className="text-[11px] text-amber-400 font-mono">{inferError}</p>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-text-muted">Press ⌘ + Enter to start</p>
            <button
              onClick={() => submit(value)}
              disabled={!value.trim() || inferring}
              className={cn(
                'flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all',
                value.trim() && !inferring
                  ? 'bg-[var(--acc-a)] hover:opacity-85 text-white'
                  : 'bg-surface border border-border text-text-muted cursor-not-allowed'
              )}
            >
              {inferring ? (
                <><span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" /> Analyzing…</>
              ) : (
                <><ArrowRight size={15} /> Start Building</>
              )}
            </button>
          </div>
        </div>

        {/* Quick presets */}
        <div className="space-y-3">
          <p className="text-xs font-semibold text-text-muted uppercase tracking-wider text-center">— or pick a domain —</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DOMAIN_PRESETS.map(p => (
              <button
                key={p.label}
                onClick={() => submit(p.hint)}
                disabled={inferring}
                className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border border-border bg-card hover:bg-hover hover:border-violet-500/40 text-text-secondary hover:text-text-primary transition-all text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="text-xl">{p.label.split(' ')[0]}</span>
                <span>{p.label.split(' ').slice(1).join(' ')}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ─── Progress Pip ─────────────────────────────────────────────────────────────

function ProgressPips({ done, total }: { done: number; total: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn('w-2 h-2 rounded-full transition-all',
            i < done ? 'bg-emerald-400' : i === done ? 'bg-amber-400 animate-pulse' : 'bg-border'
          )}
        />
      ))}
    </div>
  )
}

// ─── Main ScratchBuilder ──────────────────────────────────────────────────────

export default function ScratchBuilder() {
  const [phase, setPhase] = useState<'goal' | 'building'>('goal')
  const [goalText, setGoalText] = useState('')
  const [goalContext, setGoalContext] = useState<GoalContext | null>(null)
  const [tables, setTables] = useState<ScratchTable[]>([])
  const [editingTable, setEditingTable] = useState<ScratchTable | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [prefillName, setPrefillName] = useState<string | undefined>()
  const [showDDL, setShowDDL] = useState(false)
  const [ddlCopied, setDdlCopied] = useState(false)

  const hint = useMemo(() => computeHint(tables, goalContext), [tables, goalContext])
  const entities = useMemo(() => toDesignEntities(tables), [tables])
  const relationships = useMemo(() => toDesignRelationships(tables), [tables])
  const ddl = useMemo(() => generateDDL(tables), [tables])

  const handleStart = useCallback((goal: string, ctx: GoalContext) => {
    setGoalText(goal)
    setGoalContext(ctx)
    setPhase('building')
  }, [])

  const openNewForm = useCallback((prefill?: string) => {
    setEditingTable(null)
    setPrefillName(prefill)
    setShowForm(true)
  }, [])

  const openEditForm = useCallback((table: ScratchTable) => {
    setEditingTable(table)
    setPrefillName(undefined)
    setShowForm(true)
  }, [])

  const handleSave = useCallback((saved: ScratchTable) => {
    setTables(prev => {
      const idx = prev.findIndex(t => t.id === saved.id)
      if (idx >= 0) return prev.map(t => t.id === saved.id ? saved : t)
      return [...prev, saved]
    })
    setShowForm(false)
    setEditingTable(null)
    setPrefillName(undefined)
  }, [])

  const handleHintAction = useCallback((tableName?: string, label?: string) => {
    if (tableName) {
      const table = tables.find(t => t.id === tableName)
      if (table) { openEditForm(table); return }
    }
    // "Add X" action — prefill the name from the hint label
    if (label) {
      const match = label.match(/Add (.+)/i)
      if (match) { openNewForm(match[1].trim()); return }
    }
    openNewForm()
  }, [tables, openEditForm, openNewForm])

  const copyDDL = async () => {
    await navigator.clipboard.writeText(ddl)
    setDdlCopied(true)
    setTimeout(() => setDdlCopied(false), 2000)
  }

  // ── Goal phase ──────────────────────────────────────────────────────────────
  if (phase === 'goal') {
    return <GoalPhase onStart={handleStart} />
  }

  // ── Building phase ──────────────────────────────────────────────────────────
  const goalProgress = goalContext && goalContext.expectedTables.length > 0 ? {
    done: goalContext.expectedTables.filter(e => tablePresent(tables, e)).length,
    total: goalContext.expectedTables.length,
  } : null

  return (
    <div className="flex flex-col gap-4 w-full">

      {/* Goal + progress bar */}
      {goalContext && (
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-border bg-surface/60">
          <span className="text-lg">{goalContext.emoji}</span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold text-text-primary truncate">{goalContext.domain}</p>
              {goalProgress && (
                <span className="text-[10px] text-text-muted shrink-0">
                  {goalProgress.done}/{goalProgress.total} core tables
                </span>
              )}
            </div>
            <p className="text-[11px] text-text-muted truncate">{goalText}</p>
          </div>
          {goalProgress && (
            <ProgressPips done={goalProgress.done} total={goalProgress.total} />
          )}
          <button
            onClick={() => { setPhase('goal'); setTables([]) }}
            className="text-[11px] text-text-muted hover:text-indigo-400 transition-colors flex items-center gap-1 shrink-0"
          >
            <Pencil size={11} /> Change
          </button>
        </div>
      )}

      {/* Hint Banner */}
      <AnimatePresence mode="wait">
        <motion.div
          key={hint.title}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
          className={cn(
            'flex items-start gap-3 px-4 py-3 rounded-xl border text-sm',
            hint.level === 'success'
              ? 'bg-emerald-500/8 border-emerald-500/25 text-emerald-300'
              : hint.level === 'goal'
              ? 'bg-violet-500/8 border-violet-500/25 text-violet-300'
              : hint.level === 'warn'
              ? 'bg-amber-500/8 border-amber-500/25 text-amber-300'
              : 'bg-indigo-500/8 border-indigo-500/25 text-indigo-300'
          )}
        >
          <span className="mt-0.5 shrink-0">{hint.icon}</span>
          <div className="flex-1 min-w-0">
            <span className="font-semibold">{hint.title}</span>
            {hint.progress && <ProgressPips done={hint.progress.done} total={hint.progress.total} />}
            <p className="text-[12px] mt-0.5 opacity-85 leading-snug">{hint.body}</p>
          </div>
          {hint.action && (
            <button
              onClick={() => handleHintAction(hint.action?.tableName, hint.action?.label)}
              className={cn(
                'shrink-0 flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all whitespace-nowrap',
                hint.level === 'goal'
                  ? 'border-violet-500/40 bg-violet-500/15 hover:bg-violet-500/25'
                  : hint.level === 'warn'
                  ? 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20'
                  : 'border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20'
              )}
            >
              {hint.action.label} <ArrowRight size={11} />
            </button>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Canvas */}
        <div className="lg:col-span-3 flex flex-col gap-3">
          {/* Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => openNewForm()}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--acc-a)] hover:opacity-85 text-white text-sm font-semibold transition-all"
            >
              <Plus size={14} /> Add Table
            </button>
            {tables.length > 0 && (
              <button
                onClick={() => setShowDDL(v => !v)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-all',
                  showDDL
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-surface border-border text-text-muted hover:text-text-primary hover:border-indigo-500/40'
                )}
              >
                <Database size={13} /> {showDDL ? 'Hide DDL' : 'View DDL'}
              </button>
            )}
            {tables.length > 0 && (
              <span className="ml-auto text-xs text-text-muted">
                {tables.length} table{tables.length !== 1 ? 's' : ''} · {entities.reduce((s, e) => s + e.columns.length, 0)} columns
              </span>
            )}
          </div>

          {/* DDL panel */}
          <AnimatePresence>
            {showDDL && tables.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="rounded-xl border border-border overflow-hidden"
              >
                <div className="flex items-center justify-between px-3 py-2 bg-surface border-b border-border">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 rounded-full bg-red-500/60" />
                      <span className="w-2 h-2 rounded-full bg-amber-500/60" />
                      <span className="w-2 h-2 rounded-full bg-emerald-500/60" />
                    </div>
                    <span className="text-[10px] text-text-muted font-mono">schema.sql</span>
                  </div>
                  <button
                    onClick={copyDDL}
                    className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg border border-border hover:border-indigo-500/40 text-text-muted hover:text-indigo-400 transition-all"
                  >
                    <Copy size={10} /> {ddlCopied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <pre className="px-4 py-3 text-[11px] font-mono text-emerald-300 bg-canvas/80 overflow-x-auto leading-relaxed max-h-52">{ddl}</pre>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Table cards */}
          {tables.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center h-72 gap-4 rounded-2xl border border-dashed border-border bg-surface/30"
            >
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                <Database size={24} className="text-indigo-400/60" />
              </div>
              <div className="text-center space-y-1">
                <p className="text-sm font-semibold text-text-primary">Canvas is empty</p>
                <p className="text-xs text-text-muted max-w-xs">
                  Follow the hint above to add your first table
                </p>
              </div>
              <button
                onClick={() => openNewForm(goalContext?.expectedTables[0]?.name)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 hover:bg-indigo-500/25 text-indigo-300 text-xs font-semibold transition-all"
              >
                <Plus size={13} />
                {goalContext?.expectedTables[0]
                  ? `Add "${goalContext.expectedTables[0].name}" table`
                  : 'Add your first table'}
              </button>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <AnimatePresence>
                {tables.map(table => (
                  <TableCard
                    key={table.id}
                    table={table}
                    onEdit={() => openEditForm(table)}
                    onDelete={() => setTables(prev => prev.filter(t => t.id !== table.id))}
                  />
                ))}
              </AnimatePresence>
              <motion.button
                layout
                onClick={() => openNewForm()}
                className="flex flex-col items-center justify-center gap-2 h-24 rounded-xl border-2 border-dashed border-border hover:border-indigo-500/40 hover:bg-indigo-500/5 text-text-muted hover:text-indigo-400 transition-all group"
              >
                <Plus size={18} className="group-hover:scale-110 transition-transform" />
                <span className="text-xs font-medium">Add Table</span>
              </motion.button>
            </div>
          )}
        </div>

        {/* Intelligence Panel */}
        <div className="lg:col-span-2 h-[580px]">
          <LiveIntelligencePanel entities={entities} relationships={relationships} persona="student" />
        </div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {showForm && (
          <TableForm
            initial={editingTable
              ? editingTable
              : prefillName
              ? {
                  id: '',
                  name: prefillName,
                  icon: pickIcon(prefillName),
                  columns: defaultColumns(),
                }
              : undefined
            }
            onSave={handleSave}
            onClose={() => { setShowForm(false); setEditingTable(null); setPrefillName(undefined) }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
