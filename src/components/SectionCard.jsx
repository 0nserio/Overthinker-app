export default function SectionCard({ icon: Icon, title, action, className = '', children }) {
  return (
    <section className={`card ${className}`}>
      <div className="card-heading">
        <h2>{Icon && <Icon size={18} aria-hidden="true" />}{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
