import { motion } from 'framer-motion';

export default function Card({ children, className = '', hover = true, delay = 0, ...props }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className={`${hover ? 'card' : 'card-static'} ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
}
