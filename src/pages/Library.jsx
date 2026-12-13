import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { libraryTopics } from '../data/library.js'
import { formatDate } from '../utils/dates.js'

const dateFormat = { month: 'short', day: 'numeric', year: 'numeric' }

export default function Library() {
  return (
    <div className="page-stack motion-workspace">
      <a className="text-link self-start" href="#reflect"><ArrowLeft size={15} />Back to Reflect</a>
      <div className="page-heading"><h1>Library</h1></div>
      <p className="card-description">Resource summaries are available offline. Original articles open in a new tab and need an internet connection.</p>

      <div className="library-grid">
        {libraryTopics.map(({ id, topic, title, publisher, description, publishedOn, updatedOn, url }) => {
          const date = publishedOn ?? updatedOn
          return (
            <section className="card library-resource" key={id} aria-labelledby={`library-${id}`}>
              <h2 id={`library-${id}`}>{topic}</h2>
              <h3>{title}</h3>
              <p className="library-meta">
                {publisher}
                {date && <> · {updatedOn ? 'Updated ' : ''}<time dateTime={date}>{formatDate(date, dateFormat)}</time></>}
              </p>
              <p className="card-description">{description}</p>
              <a className="text-link" href={url} target="_blank" rel="noopener noreferrer"
                aria-label={`Read ${title} (opens in a new tab)`}>Read source <ArrowUpRight size={14} aria-hidden="true" /></a>
            </section>
          )
        })}
      </div>
    </div>
  )
}
