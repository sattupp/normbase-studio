import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function nfColor(nf: string): string {
  if (nf === 'BCNF') return 'text-emerald-400'
  if (nf === '3NF') return 'text-blue-400'
  if (nf === '2NF') return 'text-amber-400'
  if (nf === '1NF') return 'text-orange-400'
  return 'text-red-400'
}

export function nfBg(nf: string): string {
  if (nf === 'BCNF') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
  if (nf === '3NF') return 'bg-blue-500/15 text-blue-300 border-blue-500/30'
  if (nf === '2NF') return 'bg-amber-500/15 text-amber-300 border-amber-500/30'
  if (nf === '1NF') return 'bg-orange-500/15 text-orange-300 border-orange-500/30'
  return 'bg-red-500/15 text-red-300 border-red-500/30'
}

export function severityColor(s: string): string {
  if (s === 'critical') return 'text-red-400 bg-red-500/10 border-red-500/30'
  if (s === 'high') return 'text-orange-400 bg-orange-500/10 border-orange-500/30'
  if (s === 'medium') return 'text-amber-400 bg-amber-500/10 border-amber-500/30'
  return 'text-blue-400 bg-blue-500/10 border-blue-500/30'
}

export const DEMO_SCHEMAS: Record<string, { label: string; ddl: string }> = {
  ecommerce: {
    label: 'E-Commerce Orders',
    ddl: `CREATE TABLE orders (
  order_id SERIAL PRIMARY KEY,
  customer_id INT,
  customer_name VARCHAR(120),
  customer_email VARCHAR(255),
  customer_city VARCHAR(100),
  product_id INT,
  product_name VARCHAR(200),
  product_category VARCHAR(100),
  product_price DECIMAL(10,2),
  quantity INT,
  tag_1 VARCHAR(50),
  tag_2 VARCHAR(50),
  tag_3 VARCHAR(50),
  order_date TIMESTAMP,
  status VARCHAR(50)
);`
  },
  inventory: {
    label: 'Inventory System',
    ddl: `CREATE TABLE products (
  product_id SERIAL PRIMARY KEY,
  sku VARCHAR(50),
  name VARCHAR(200),
  stock_quantity INT NOT NULL DEFAULT 0,
  price DECIMAL(10,2),
  status VARCHAR(30) DEFAULT 'active',
  category VARCHAR(100),
  supplier_id INT,
  last_updated TIMESTAMP
);

CREATE TABLE orders (
  order_id SERIAL PRIMARY KEY,
  product_id INT REFERENCES products(product_id),
  customer_id INT,
  quantity INT,
  total_amount DECIMAL(10,2),
  payment_status VARCHAR(30),
  order_status VARCHAR(30),
  created_at TIMESTAMP
);`
  },
  university: {
    label: 'University Enrollment',
    ddl: `CREATE TABLE enrollment (
  student_id INT,
  course_id INT,
  semester VARCHAR(20),
  student_name VARCHAR(150),
  student_email VARCHAR(255),
  advisor_id INT,
  advisor_name VARCHAR(150),
  course_name VARCHAR(200),
  course_credits INT,
  instructor_id INT,
  instructor_name VARCHAR(150),
  grade DECIMAL(3,2),
  PRIMARY KEY (student_id, course_id, semester)
);`
  }
}
