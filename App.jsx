import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen, Users, LayoutDashboard, RefreshCw,
  Plus, Trash2, Library, ArrowLeftRight, Search, LogIn,
  LogOut, Home, X, Clock, CheckCircle,
  Menu, ChevronRight, TrendingUp, Star, Activity, Minus,
  UserRound, LockKeyhole, Zap
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

const APP_BASE_URL = (
  import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin
).replace(/\/+$/, '')
const API = import.meta.env.VITE_API_URL || (
  import.meta.env.DEV
    ? ''
    : `${window.location.protocol}//${window.location.hostname}:8000`
)
const bookInfoCache = new Map()
const coverPalettes = [
  { dark: '#111a3b', middle: '#334c88', accent: '#a5dcdf', glow: '#e8b87a' },
  { dark: '#162f3c', middle: '#28706e', accent: '#b0e2c6', glow: '#e8bd77' },
  { dark: '#342044', middle: '#74436c', accent: '#f0b2a1', glow: '#f5ce83' },
  { dark: '#182b4b', middle: '#386996', accent: '#a9d8f0', glow: '#eed19a' },
  { dark: '#243321', middle: '#58734e', accent: '#d1d99c', glow: '#ecc78a' }
]

function formatDashboardDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(undefined, {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
}

function DashboardActivityChart({ loans, books, students }) {
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - (5 - index))
    return {
      date,
      key: `${date.getFullYear()}-${date.getMonth()}`
    }
  })

  const activity = months.map(({ key }) => {
    const issued = loans.filter(loan => {
      const date = new Date(loan.issued_at)
      return `${date.getFullYear()}-${date.getMonth()}` === key
    }).length
    const returned = loans.filter(loan => {
      if (!loan.returned_at) return false
      const date = new Date(loan.returned_at)
      return `${date.getFullYear()}-${date.getMonth()}` === key
    }).length
    return { issued, returned }
  })

  const maxValue = Math.max(1, ...activity.flatMap(item => [item.issued, item.returned]))
  const scaleMax = Math.max(5, Math.ceil(maxValue / 5) * 5)
  const chart = { left: 38, right: 480, top: 14, bottom: 144 }
  const pointFor = (value, index) => ({
    x: chart.left + (chart.right - chart.left) * index / (months.length - 1),
    y: chart.bottom - value / scaleMax * (chart.bottom - chart.top)
  })
  const issuedPoints = activity.map((item, index) => pointFor(item.issued, index))
  const returnedPoints = activity.map((item, index) => pointFor(item.returned, index))
  const pointString = points => points.map(point => `${point.x},${point.y}`).join(' ')

  const studentDegrees = new Map()
  const bookDegrees = new Map()
  const pairEdges = new Map()
  loans.forEach(loan => {
    studentDegrees.set(
      loan.student_id,
      (studentDegrees.get(loan.student_id) || 0) + 1
    )
    bookDegrees.set(
      loan.book_id,
      (bookDegrees.get(loan.book_id) || 0) + 1
    )

    const key = `${loan.student_id}:${loan.book_id}`
    const edge = pairEdges.get(key) || {
      studentId: loan.student_id,
      bookId: loan.book_id,
      loanCount: 0,
      activeCount: 0,
      returnedCount: 0
    }
    edge.loanCount += 1
    if (loan.returned_at) edge.returnedCount += 1
    else edge.activeCount += 1
    pairEdges.set(key, edge)
  })

  const studentNames = new Map(students.map(student => [student.id, student.name]))
  const bookTitles = new Map(books.map(book => [book.id, book.title]))
  const networkStudents = [...studentDegrees.entries()]
    .sort((first, second) =>
      second[1] - first[1] || first[0] - second[0]
    )
    .slice(0, 4)
    .map(([id, degree], index) => ({
      id,
      degree,
      name: studentNames.get(id) || `Student ${id}`,
      y: 38 + index * 30
    }))
  const networkBooks = [...bookDegrees.entries()]
    .sort((first, second) =>
      second[1] - first[1] || first[0] - second[0]
    )
    .slice(0, 4)
    .map(([id, degree], index) => ({
      id,
      degree,
      title: bookTitles.get(id) || 'Book',
      y: 38 + index * 30
    }))
  const studentPositions = new Map(
    networkStudents.map(node => [node.id, node.y])
  )
  const bookPositions = new Map(
    networkBooks.map(node => [node.id, node.y])
  )
  const visibleEdges = [...pairEdges.values()].filter(edge =>
    studentPositions.has(edge.studentId) &&
    bookPositions.has(edge.bookId)
  )
  const vertexCount = books.length + students.length
  const activeEdgeCount = loans.filter(loan => !loan.returned_at).length
  const returnedEdgeCount = loans.length - activeEdgeCount
  const averageDegree = vertexCount
    ? (2 * loans.length / vertexCount).toFixed(2)
    : '0.00'
  const shortLabel = (label, maxLength) =>
    label.length > maxLength ? `${label.slice(0, maxLength - 3)}...` : label

  return (
    <div className="activity-chart">
      <div className="chart-legend">
        <span><i className="legend-borrowed" /> Borrowed books</span>
        <span><i className="legend-returned" /> Returned books</span>
      </div>
      <svg viewBox="0 0 500 184" role="img" aria-label="Monthly borrowed and returned book activity">
        {[0, 1, 2, 3, 4].map(step => {
          const value = scaleMax * (4 - step) / 4
          const y = chart.top + (chart.bottom - chart.top) * step / 4
          return (
            <g key={step}>
              <line x1={chart.left} y1={y} x2={chart.right} y2={y} className="chart-grid-line" />
              <text x="27" y={y + 4} className="chart-axis-label" textAnchor="end">
                {Math.round(value)}
              </text>
            </g>
          )
        })}
        <polyline points={pointString(issuedPoints)} className="chart-line chart-line-borrowed" />
        <polyline points={pointString(returnedPoints)} className="chart-line chart-line-returned" />
        {issuedPoints.map((point, index) => (
          <circle key={`issued-${index}`} cx={point.x} cy={point.y} r="4" className="chart-dot chart-dot-borrowed" />
        ))}
        {returnedPoints.map((point, index) => (
          <circle key={`returned-${index}`} cx={point.x} cy={point.y} r="4" className="chart-dot chart-dot-returned" />
        ))}
        {months.map(({ date }, index) => {
          const x = chart.left + (chart.right - chart.left) * index / (months.length - 1)
          return (
            <text key={date.toISOString()} x={x} y="169" className="chart-axis-label" textAnchor="middle">
              {date.toLocaleDateString(undefined, { month: 'short' })}
            </text>
          )
        })}
      </svg>
      <section className="dashboard-network-model" aria-labelledby="loan-network-title">
        <div className="dashboard-network-heading">
          <div>
            <strong id="loan-network-title">Borrowing Network</strong>
            <small>Bipartite multigraph · top 4 per group by degree</small>
          </div>
          <span>G = (V, E)</span>
        </div>
        <svg
          className="dashboard-network-svg"
          viewBox="0 0 520 164"
          role="img"
          aria-label={`Loan network with ${vertexCount} vertices and ${loans.length} loan edges`}
        >
          <text x="10" y="17" className="network-column-label">STUDENTS</text>
          <text x="365" y="17" className="network-column-label">BOOKS</text>
          {visibleEdges.map(edge => {
            const studentY = studentPositions.get(edge.studentId)
            const bookY = bookPositions.get(edge.bookId)
            const label = studentNames.get(edge.studentId) || `Student ${edge.studentId}`
            const title = bookTitles.get(edge.bookId) || 'Book'
            return (
              <path
                key={`${edge.studentId}-${edge.bookId}`}
                d={`M 145 ${studentY} C 220 ${studentY}, 275 ${bookY}, 350 ${bookY}`}
                className={`network-edge ${edge.activeCount ? 'network-edge-active' : 'network-edge-returned'}`}
                strokeWidth={Math.min(4, 1.5 + edge.loanCount * 0.5)}
              >
                <title>
                  {label} to {title}: {edge.loanCount} loan {edge.loanCount === 1 ? 'record' : 'records'}, {edge.activeCount} active and {edge.returnedCount} returned
                </title>
              </path>
            )
          })}
          {networkStudents.map(node => (
            <g key={`student-${node.id}`}>
              <title>{node.name}: degree {node.degree}</title>
              <circle cx="145" cy={node.y} r="9" className="network-student-node" />
              <text x="130" y={node.y + 4} textAnchor="end" className="network-node-label">
                {shortLabel(node.name, 20)}
              </text>
            </g>
          ))}
          {networkBooks.map(node => (
            <g key={`book-${node.id}`}>
              <title>{node.title}: degree {node.degree}</title>
              <rect x="342" y={node.y - 8} width="16" height="16" rx="4" className="network-book-node" />
              <text x="368" y={node.y + 4} className="network-node-label">
                {shortLabel(node.title, 24)}
              </text>
            </g>
          ))}
          {loans.length === 0 && (
            <text x="260" y="90" textAnchor="middle" className="network-empty-label">
              Issue a book to create the first student–book edge.
            </text>
          )}
        </svg>
        <div className="dashboard-network-footer">
          <span><b>{vertexCount}</b> vertices</span>
          <span><b>{loans.length}</b> loan edges</span>
          <span title="For this undirected graph, average degree = 2 × loan edges / vertices">
            <b>{averageDegree}</b> average degree (2E/V)
          </span>
          <div className="network-edge-legend">
            <span><i className="network-legend-active" />{activeEdgeCount} active</span>
            <span><i className="network-legend-returned" />{returnedEdgeCount} returned</span>
          </div>
        </div>
      </section>
    </div>
  )
}

function StudentBorrowingTrendChart({ loans }) {
  const months = Array.from({ length: 5 }, (_, index) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - (4 - index))
    const key = `${date.getFullYear()}-${date.getMonth()}`
    const count = loans.filter(loan => {
      const issuedAt = new Date(loan.issued_at)
      return `${issuedAt.getFullYear()}-${issuedAt.getMonth()}` === key
    }).length
    return {
      date,
      count
    }
  })
  const maximum = Math.max(1, ...months.map(month => month.count))

  return (
    <div className="student-trend-chart" role="img" aria-label="Books borrowed over the last five months">
      {months.map(({ date, count }) => (
        <div className="student-trend-month" key={date.toISOString()} title={`${count} books borrowed`}>
          <div className="student-trend-track">
            <span style={{ height: `${Math.max(4, count / maximum * 76)}px` }} />
          </div>
          <small>{date.toLocaleDateString(undefined, { month: 'short' })}</small>
          <b>{count}</b>
        </div>
      ))}
    </div>
  )
}

function coverHashFor(book) {
  const key = `${book.id || ''}|${book.title}|${book.author}|${book.category || ''}`
  return [...key].reduce((value, character) =>
    (value * 31 + character.charCodeAt(0)) >>> 0, 0)
}

function coverTitleLines(title, maxCharacters) {
  const words = (title || 'Untitled').split(/\s+/)
  const lines = []
  let line = ''

  words.forEach(word => {
    if (line && `${line} ${word}`.length > maxCharacters) {
      lines.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  })

  if (line) lines.push(line)
  return lines.length > 4
    ? [...lines.slice(0, 3), `${lines[3].slice(0, maxCharacters - 1)}…`]
    : lines
}

function getBookInfo(book) {
  const key = `${book.title.trim().toLowerCase()}|${book.author.trim().toLowerCase()}`

  if (!bookInfoCache.has(key)) {
    const query = encodeURIComponent(`${book.title} ${book.author}`)
    const infoPromise = fetch(
      `https://www.googleapis.com/books/v1/volumes?q=${query}&maxResults=5`
    )
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        const items = data?.items || []
        const normalize = value => value?.toLowerCase().replace(/[^a-z0-9]/g, '') || ''
        const normalizedTitle = normalize(book.title)
        const matchesTitle = item => {
          const candidate = normalize(item.volumeInfo?.title)
          return Boolean(candidate) && (candidate === normalizedTitle || (
            normalizedTitle.length >= 8 &&
            (candidate.startsWith(normalizedTitle) || normalizedTitle.startsWith(candidate))
          ))
        }
        const exactItem = items.find(item =>
          normalize(item.volumeInfo?.title) === normalizedTitle
        )
        const matchingItem = exactItem || items.find(item => {
          if (!matchesTitle(item)) return false
          const authorTokens = (book.author.toLowerCase().match(/[a-z0-9]+/g) || [])
            .filter(token => token.length > 1)
          const candidates = item.volumeInfo?.authors || []
          if (!authorTokens.length || !candidates.length) return false
          return candidates.some(author => {
            const candidateTokens = author.toLowerCase().match(/[a-z0-9]+/g) || []
            const sharedTokens = authorTokens.filter(token => candidateTokens.includes(token))
            return sharedTokens.length >= Math.min(2, authorTokens.length)
          })
        })

        return {
          volumeInfo: matchingItem?.volumeInfo || items[0]?.volumeInfo || null,
          exactMatch: Boolean(matchingItem)
        }
      })
      .catch(() => null)

    bookInfoCache.set(key, infoPromise)
  }

  return bookInfoCache.get(key)
}

async function request(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new Error(data.detail || 'Something went wrong')
  }

  return data
}

function BookCover({ book, large = false }) {
  const [image, setImage] = useState('')
  const coverRef = useRef(null)
  const hash = coverHashFor(book)
  const palette = coverPalettes[hash % coverPalettes.length]
  const variant = hash % 8
  const normalized = `${book.title} ${book.category || ''}`.toLowerCase()
  const motif = /chem|physics|biology|science|atom|molecule/.test(normalized)
    ? 'science'
    : /math|algebra|geometry|statistic|analysis|data/.test(normalized)
      ? 'math'
      : /computer|program|software|coding|technology|artificial intelligence|\bai\b/.test(normalized)
        ? 'technology'
        : /business|finance|management|economics|marketing/.test(normalized)
          ? 'business'
          : 'creative'
  const titleFontSize = book.title.length > 54 ? 13 : book.title.length > 34 ? 15 : 18
  const titleLines = coverTitleLines(
    book.title,
    Math.floor(190 / (titleFontSize * 0.57))
  )
  const category = (book.category || 'Library Collection').toUpperCase()
  const backgroundId = `book-cover-${book.id || hash}`
  const artTransform = `translate(${hash % 13 - 6} ${((hash >>> 5) % 13) - 6}) rotate(${hash % 19 - 9} 120 108)`
  const stars = Array.from({ length: 11 }, (_, index) => ({
    x: 24 + ((hash >>> (index % 16)) + index * 37) % 192,
    y: 38 + ((hash >>> ((index + 5) % 16)) + index * 23) % 125,
    size: index % 3 === 0 ? 2 : 1.2
  }))

  useEffect(() => {
    let active = true
    let observer
    const loadCover = () => {
      getBookInfo(book).then(result => {
        const volume = result?.exactMatch ? result.volumeInfo : null
        const url = volume?.imageLinks?.thumbnail || volume?.imageLinks?.smallThumbnail
        if (active) setImage(url ? url.replace(/^http:\/\//, 'https://') : '')
      })
    }

    if (typeof IntersectionObserver === 'undefined' || !coverRef.current) {
      loadCover()
    } else {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect()
          loadCover()
        }
      }, { rootMargin: '100px' })
      observer.observe(coverRef.current)
    }

    return () => {
      active = false
      observer?.disconnect()
    }
  }, [book.id, book.title, book.author])

  return (
    <div ref={coverRef} className={`book-cover ${large ? 'book-cover-large' : ''}`}>
      {image ? (
        <img
          src={image}
          alt={`${book.title} cover`}
          loading="lazy"
          onError={() => setImage('')}
        />
      ) : (
      <svg
        viewBox="0 0 240 340"
        role="img"
        aria-label={`${book.title} illustrated book cover`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={`${backgroundId}-background`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.dark} />
            <stop offset="58%" stopColor={palette.middle} />
            <stop offset="100%" stopColor={palette.dark} />
          </linearGradient>
          <linearGradient id={`${backgroundId}-title`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.dark} stopOpacity="0" />
            <stop offset="100%" stopColor={palette.dark} stopOpacity=".96" />
          </linearGradient>
          <radialGradient id={`${backgroundId}-glow`}>
            <stop offset="0%" stopColor={palette.glow} stopOpacity=".9" />
            <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="240" height="340" rx="14" fill={`url(#${backgroundId}-background)`} />
        <circle cx="174" cy="93" r="80" fill={`url(#${backgroundId}-glow)`} opacity=".42" />
        <path d="M0 166 Q58 122 119 165 T240 149 V340 H0Z" fill="#09152b" opacity=".18" />
        {variant === 0 && (
          <path d="M0 48 L102 0 H240 V44 L52 171 H0Z" fill={palette.accent} opacity=".16" />
        )}
        {variant === 1 && (
          <g fill="none" stroke={palette.glow} opacity=".5">
            {[0, 1, 2].map(index => (
              <circle key={index} cx={188 - index * 13} cy={48 + index * 13} r={18 + index * 13} strokeWidth="2" />
            ))}
          </g>
        )}
        {variant === 2 && (
          <g fill={palette.accent} opacity=".12">
            <path d="M0 142 L112 42 L137 58 L28 166Z" />
            <path d="M54 170 L165 70 L180 84 L82 180Z" />
          </g>
        )}
        {variant === 3 && (
          <g fill="none" stroke={palette.glow} strokeWidth="1.5" opacity=".6">
            <path d="M20 55 H220 M20 64 H220 M20 73 H220" />
            <path d="M34 42 V152 M43 42 V152 M52 42 V152" />
          </g>
        )}
        {variant === 4 && (
          <g fill={palette.accent} opacity=".2">
            <path d="M22 133 L83 52 L119 83 L60 158Z" />
            <path d="M119 148 L176 63 L216 91 L167 157Z" />
          </g>
        )}
        {variant === 5 && (
          <g fill="none" stroke={palette.glow} strokeWidth="3" opacity=".48">
            <path d="M27 68 C78 42 152 94 213 57" />
            <path d="M22 87 C81 61 154 112 218 75" />
            <path d="M25 106 C83 80 153 130 215 94" />
          </g>
        )}
        {variant === 6 && (
          <g stroke={palette.accent} strokeWidth="1.5" opacity=".35">
            {[0, 1, 2, 3, 4, 5].map(index => (
              <path key={index} d={`M120 108 L${24 + index * 38} ${42 + (index % 2) * 102}`} />
            ))}
          </g>
        )}
        {variant === 7 && (
          <g fill="none" stroke={palette.accent} strokeWidth="2" opacity=".55">
            <path d="M18 61 Q70 28 120 61 T222 61" />
            <path d="M18 75 Q70 42 120 75 T222 75" />
            <path d="M18 89 Q70 56 120 89 T222 89" />
          </g>
        )}
        <g fill={palette.accent} opacity=".72">
          {stars.map((star, index) => (
            <circle key={index} cx={star.x} cy={star.y} r={star.size} />
          ))}
        </g>
        {motif === 'science' && (
          <g transform={artTransform} fill="none" stroke={palette.accent}>
            <ellipse cx="120" cy="108" rx="72" ry="27" strokeWidth="2" opacity=".9" />
            <ellipse cx="120" cy="108" rx="72" ry="27" strokeWidth="2" opacity=".75" transform="rotate(58 120 108)" />
            <ellipse cx="120" cy="108" rx="72" ry="27" strokeWidth="2" opacity=".75" transform="rotate(-58 120 108)" />
            <circle cx="120" cy="108" r="9" fill={palette.glow} stroke="none" />
            <circle cx="183" cy="75" r="5" fill={palette.accent} stroke="none" />
          </g>
        )}
        {motif === 'math' && (
          <g transform={artTransform} fill="none" stroke={palette.accent} strokeWidth="2">
            <circle cx="120" cy="105" r="58" opacity=".35" />
            <circle cx="120" cy="105" r="42" opacity=".7" />
            <circle cx="120" cy="105" r="24" opacity=".9" />
            <path d="M57 142 L92 119 L116 130 L153 80 L184 96" stroke={palette.glow} strokeWidth="3" />
            <circle cx="153" cy="80" r="5" fill={palette.glow} stroke="none" />
          </g>
        )}
        {motif === 'technology' && (
          <g transform={artTransform} fill="none" stroke={palette.accent} strokeWidth="2" opacity=".9">
            <path d="M35 81 H79 L96 98 H145 L164 78 H207" />
            <path d="M43 132 H76 L94 114 H146 L163 132 H199" />
            <path d="M120 59 V84 M120 132 V155 M73 81 V64 M178 78 V59" />
            <rect x="91" y="92" width="58" height="31" rx="7" fill="#ffffff0c" />
            <circle cx="35" cy="81" r="4" fill={palette.glow} stroke="none" />
            <circle cx="207" cy="81" r="4" fill={palette.glow} stroke="none" />
            <circle cx="43" cy="132" r="4" fill={palette.glow} stroke="none" />
            <circle cx="199" cy="132" r="4" fill={palette.glow} stroke="none" />
            <circle cx="120" cy="59" r="4" fill={palette.glow} stroke="none" />
            <circle cx="120" cy="155" r="4" fill={palette.glow} stroke="none" />
          </g>
        )}
        {motif === 'business' && (
          <g transform={artTransform}>
            <path d="M35 148 V112 H68 V148 M78 148 V82 H111 V148 M121 148 V99 H151 V148 M162 148 V65 H199 V148" fill="#ffffff12" stroke={palette.accent} strokeWidth="2" />
            <path d="M35 92 L79 72 L111 86 L163 48 L201 59" fill="none" stroke={palette.glow} strokeWidth="3" />
            <path d="M188 49 L201 59 L186 64" fill="none" stroke={palette.glow} strokeWidth="3" />
          </g>
        )}
        {motif === 'creative' && (
          <g transform={artTransform}>
            <circle cx="120" cy="104" r="52" fill={palette.glow} opacity=".25" />
            <path d="M18 146 Q63 96 107 142 T222 111 V178 H18Z" fill={palette.accent} opacity=".24" />
            <path d="M18 161 Q73 119 123 158 T222 137 V186 H18Z" fill={palette.glow} opacity=".34" />
            <path d="M87 102 C87 77 113 64 135 75 C115 77 105 99 115 117 C124 135 146 140 162 129 C148 154 112 157 95 137 C87 128 84 115 87 102Z" fill={palette.accent} opacity=".86" />
            <path d="M44 76 L48 86 L58 90 L48 94 L44 104 L40 94 L30 90 L40 86Z" fill={palette.glow} />
            <path d="M184 92 L187 99 L194 102 L187 105 L184 112 L181 105 L174 102 L181 99Z" fill="white" opacity=".85" />
          </g>
        )}
        <rect y="170" width="240" height="170" fill={`url(#${backgroundId}-title)`} />
        <path d="M24 188 H64" stroke={palette.glow} strokeWidth="3" strokeLinecap="round" />
        <text x="24" y="181" fill={palette.accent} fontSize="8" fontWeight="700" letterSpacing="2">
          {category.length > 24 ? `${category.slice(0, 22)}…` : category}
        </text>
        <text x="24" y="209" fill="#ffffffa8" fontSize="7" letterSpacing="2">
          SMARTLIB • BOOK COLLECTION
        </text>
        {titleLines.map((line, index) => (
          <text
            key={index}
            x="24"
            y={235 + index * (titleFontSize + 4)}
            fill="white"
            fontSize={titleFontSize}
            fontWeight="700"
            letterSpacing=".2"
          >
            {line}
          </text>
        ))}
        <path d="M24 315 H216" stroke={palette.accent} strokeOpacity=".6" />
        <text x="24" y="329" fill="#ffffffa8" fontSize="7" letterSpacing="1.5">
          {book.author.toUpperCase().slice(0, 30)}
        </text>
      </svg>
      )}
    </div>
  )
}

function BookDetails({ book, busy, onBack, onBookNow }) {
  const [bookInfo, setBookInfo] = useState(null)

  useEffect(() => {
    let active = true

    getBookInfo(book).then(result => {
      if (active) setBookInfo(result)
    })

    return () => { active = false }
  }, [book.title, book.author])

  const metadata = bookInfo?.exactMatch ? bookInfo.volumeInfo : null
  const details = [
    ['Author', book.author],
    ['Category', book.category || 'General'],
    ['Publisher', metadata?.publisher],
    ['Published', metadata?.publishedDate],
    ['Pages', metadata?.pageCount],
    ['Available copies', `${book.available_copies} of ${book.total_copies}`],
    ['Library record', `#${book.id}`]
  ].filter(([, value]) => value !== undefined && value !== null && value !== '')

  return (
    <section className="book-details-page">
      <button className="detail-back-button" onClick={onBack}>
        <ChevronRight size={17} className="back-chevron" />
        Back to books
      </button>

      <div className="book-details-layout">
        <BookCover book={book} large />

        <div className="book-details-card">
          <span className="book-category">{book.category || 'General'}</span>
          <h2>{book.title}</h2>
          <div className="book-details-divider" />

          <dl className="book-details-list">
            {details.map(([label, value]) => (
              <div className="book-detail-row" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <button
            className="book-now-button"
            onClick={onBookNow}
            disabled={busy || book.available_copies < 1}
          >
            {busy
              ? 'Please wait...'
              : book.available_copies > 0
                ? 'Continue to Issue'
                : 'Currently unavailable'}
          </button>
        </div>
      </div>
    </section>
  )
}

function BookSearch({
  books,
  search,
  onSearchChange,
  onSelectBook,
  selectedBookId
}) {
  return (
    <div className="opac-catalog">
      <label className="opac-search" htmlFor="library-search">
        <Search size={18} />
        <input
          id="library-search"
          type="search"
          placeholder="Search title, author or subject"
          value={search}
          onChange={event => onSearchChange(event.target.value)}
        />
        {search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onSearchChange('')}
          >
            <X size={17} />
          </button>
        )}
      </label>

      <div className="opac-results-heading">
        <h2>Books</h2>
        <span>{books.length} {books.length === 1 ? 'result' : 'results'}</span>
      </div>

      <div className="opac-results">
        {books.length > 0 ? books.map(book => (
          <button
            className={`opac-result ${book.id === selectedBookId ? 'opac-result-selected' : ''}`}
            key={book.id}
            aria-pressed={selectedBookId === undefined
              ? undefined
              : selectedBookId === book.id}
            onClick={() => onSelectBook(book)}
          >
            <span className="opac-result-cover">
              <BookCover book={book} />
            </span>
            <span className="opac-result-info">
              <strong>{book.title}</strong>
              <span>Author: {book.author}</span>
              <span>Accession No: {book.id}</span>
              <span className={book.available_copies > 0 ? 'available' : 'unavailable'}>
                {book.available_copies > 0
                  ? `${book.available_copies} available`
                  : 'Currently unavailable'}
              </span>
            </span>
            <ChevronRight className="opac-result-arrow" size={18} />
          </button>
        )) : (
          <p className="empty">
            {search
              ? 'No books match your search. Try another title or author.'
              : 'No books are available in the catalog yet.'}
          </p>
        )}
      </div>
    </div>
  )
}

function getBookRecommendations(book, books) {
  const ignoredTitleWords = new Set([
    'the', 'for', 'with', 'and', 'edition', 'second', 'first', 'third',
    'volume', 'vol'
  ])
  const titleWords = new Set(
    book.title.toLowerCase().split(/[^a-z0-9]+/)
      .filter(word => word.length > 2 && !ignoredTitleWords.has(word))
  )
  const author = book.author.trim().toLowerCase()
  const category = book.category.trim().toLowerCase()

  return books
    .filter(candidate => candidate.id !== book.id)
    .map(candidate => {
      const sharedTitleWords = [...new Set(
        candidate.title.toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter(word => titleWords.has(word))
      )]
      const sameAuthor = candidate.author.trim().toLowerCase() === author
      const sameCategory = candidate.category.trim().toLowerCase() === category
      const reasons = []
      let score = 0

      if (sameCategory) {
        score += 3
        reasons.push(`Same category: ${candidate.category}`)
      }
      if (sameAuthor) {
        score += 2
        reasons.push('Same author')
      }
      if (sharedTitleWords.length) {
        score += sharedTitleWords.length * 2
        reasons.push(`Related title: ${sharedTitleWords.join(', ')}`)
      }

      return { book: candidate, score, reason: reasons.join(' · ') }
    })
    .filter(recommendation => recommendation.score > 0)
    .sort((first, second) =>
      second.score - first.score ||
      second.book.available_copies - first.book.available_copies ||
      first.book.title.localeCompare(second.book.title)
    )
    .slice(0, 5)
}

function WelcomeScreen({ onEnter, onRegister }) {
  const [name, setName] = useState('')
  const [usn, setUsn] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function enterWorkspace(e) {
    e.preventDefault()
    setError('')

    if (!name.trim() || !usn.trim()) {
      setError('Please enter your name and USN.')
      return
    }

    setBusy(true)

    try {
      const cleanUsn = usn.trim().toUpperCase()
      let student

      const lookup = await fetch(
        `${API}/api/students/usn/${encodeURIComponent(cleanUsn)}`
      )

      if (lookup.ok) {
        student = await lookup.json()
      } else if (lookup.status === 404) {
        throw new Error('You are not registered yet. Use the student registration link below.')
      } else {
        throw new Error('Unable to access student records.')
      }

      onEnter(student)
    } catch (err) {
      setError(err.message || 'Unable to connect to library.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="welcome-screen">
      <section className="welcome-left">
        <div className="welcome-brand">
          <div className="welcome-brand-icon"><BookOpen size={54} /></div>
          <div>
            <strong>SmartLib <span>AI</span></strong>
            <small>SMART LIBRARY MANAGEMENT</small>
          </div>
        </div>

        <div className="welcome-hero-copy">
          <h1>Discover. Learn. <span>Grow.</span></h1>
          <p>Your intelligent library companion<br />for a smarter tomorrow.</p>
          <div className="welcome-feature-list">
            <div><BookOpen size={25} /><span>Explore<br />Books</span></div>
            <div><Zap size={25} /><span>Track<br />Loans</span></div>
            <div><TrendingUp size={25} /><span>Manage<br />Library</span></div>
          </div>
        </div>
        <div className="welcome-public-qr">
          <QRCodeSVG
            value={`${APP_BASE_URL}/scan`}
            size={104}
            level="M"
            includeMargin
            aria-label="Shared QR code to open SmartLib"
          />
          <div>
            <span className="welcome-public-qr-kicker">QUICK ACCESS</span>
            <strong>Scan to open SmartLib</strong>
            <small>Registered students can sign in. New students can register.</small>
          </div>
        </div>
      </section>

      <div className="welcome-right">
        <div className="login-card">
          <div className="login-logo">
            <BookOpen size={42} />
          </div>

          <h2>Welcome Back!</h2>
          <p className="login-description">
            Access your library account
          </p>

          <form className="welcome-form" onSubmit={enterWorkspace}>
            <label className="welcome-input">
              <UserRound size={19} aria-hidden="true" />
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Student Name"
                aria-label="Student Name"
                autoComplete="name"
                required
              />
            </label>

            <label className="welcome-input">
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                value={usn}
                onChange={e => setUsn(e.target.value)}
                placeholder="USN"
                aria-label="USN"
                autoComplete="username"
                required
              />
            </label>

            {error && <div className="notice error">{error}</div>}

            <button className="welcome-enter" type="submit" disabled={busy}>
              <LogIn size={19} />
              {busy ? 'Please wait...' : 'Enter Library'}
            </button>
          </form>

          <div className="login-or"><span />OR<span /></div>
          <p className="login-tagline">“Knowledge is the key to a brighter future”</p>
          <div className="registration-link">
            <strong>New student?</strong>
            <button type="button" onClick={onRegister}>
              Register here
            </button>
          </div>
          <div className="login-card-book" aria-hidden="true"><BookOpen size={40} /></div>
        </div>
      </div>
    </div>
  )
}

function StudentAccessCard({ student, accessUrl }) {
  return (
    <div className="student-access-card">
      <div className="student-access-details">
        <div className="student-access-avatar">
          <Users size={30} />
        </div>
        <strong>{student.name}</strong>
        <span>Roll Number: {student.usn}</span>
        <span>{student.department}</span>
        <small>SmartLib-AI Student Access</small>
      </div>
      <div className="student-access-qr">
        <span>SCAN TO SIGN IN</span>
        <QRCodeSVG value={accessUrl} size={132} level="M" includeMargin />
        <small>Scanning this code signs you in automatically.</small>
      </div>
    </div>
  )
}

function StudentRegistrationScreen({ onBack, onContinue }) {
  const [form, setForm] = useState({
    name: '',
    usn: '',
    department: ''
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [registeredStudent, setRegisteredStudent] = useState(null)

  async function submitRegistration(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await request('/api/students/register', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          usn: form.usn.trim().toUpperCase(),
          department: form.department.trim()
        })
      })
      setRegisteredStudent(result)
    } catch (err) {
      setError(err.message || 'Unable to complete registration.')
    } finally {
      setBusy(false)
    }
  }

  if (registeredStudent) {
    const accessUrl = `${APP_BASE_URL}/student-access/${encodeURIComponent(registeredStudent.access_token)}`
    return (
      <main className="registration-page registration-complete">
        <button className="registration-back" onClick={onBack}>
          Back to sign in
        </button>
        <div className="registration-card">
          <span className="registration-kicker">REGISTRATION COMPLETE</span>
          <h1>Your SmartLib access card</h1>
          <p>Save this page for your student card details.</p>
          <StudentAccessCard student={registeredStudent} accessUrl={accessUrl} />
          <button
            className="registration-submit"
            onClick={() => onContinue(registeredStudent)}
          >
            Continue to SmartLib
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="registration-page">
      <button className="registration-back" onClick={onBack}>
        Back to sign in
      </button>
      <div className="registration-layout">
        <section className="registration-card">
          <div className="registration-brand">SmartLib-AI</div>
          <h1>Student Registration</h1>
          <p className="registration-intro">
            Register with your student details to get your digital library card.
          </p>

          <form className="registration-form" onSubmit={submitRegistration}>
            <label>
              Full Name
              <input
                autoComplete="name"
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
                required
              />
            </label>

            <label>
              Roll Number
              <input
                autoComplete="off"
                value={form.usn}
                onChange={event => setForm({ ...form, usn: event.target.value })}
                required
              />
            </label>

            <label>
              Department
              <input
                value={form.department}
                onChange={event => setForm({ ...form, department: event.target.value })}
                required
              />
            </label>

            {error && <div className="notice error">{error}</div>}

            <button
              className="registration-submit"
              type="submit"
              disabled={busy}
            >
              {busy ? 'Submitting...' : 'Submit Registration'}
            </button>
          </form>

          <p className="registration-footnote">
            Use your name, USN, and department to register.
          </p>
        </section>

        <aside className="registration-preview">
          <div className="registration-preview-icon"><BookOpen size={30} /></div>
          <span className="registration-kicker">YOUR DIGITAL LIBRARY CARD</span>
          <h2>One registration. Easy library access.</h2>
          <p>
            Your personal student card will appear here after registration.
          </p>
          <div className="registration-preview-card">
            <Users size={34} />
            <span>Student name</span>
            <small>Roll number</small>
          </div>
        </aside>
      </div>
    </main>
  )
}

function StudentAccessScreen({ accessToken, onContinue, onRegister }) {
  const [student, setStudent] = useState(null)
  const [error, setError] = useState('')
  const [loggingIn, setLoggingIn] = useState(true)
  const [notRegistered, setNotRegistered] = useState(false)

  useEffect(() => {
    let active = true
    request(`/api/students/access/${encodeURIComponent(accessToken)}`)
      .then(data => {
        if (!active) return
        setStudent(data)
        onContinue(data)
      })
      .catch(err => {
        if (active) {
          const invalidStudentQr = err.message === 'Student card not found.'
          setNotRegistered(invalidStudentQr)
          setError(invalidStudentQr
            ? 'This QR code is not linked to a registered student.'
            : err.message || 'Unable to verify this student card.')
          setLoggingIn(false)
        }
      })

    return () => { active = false }
  }, [accessToken])

  return (
    <main className="registration-page registration-complete">
      <div className="registration-card">
        <span className="registration-kicker">SMARTLIB-AI</span>
        <h1>{notRegistered ? 'Student not registered' : 'Student Access Card'}</h1>
        {error ? (
          <>
            <div className="notice error">{error}</div>
            {notRegistered && (
              <>
                <p className="registration-intro">
                  Register your student details to receive a personal access QR code.
                </p>
                <button
                  type="button"
                  className="registration-submit"
                  onClick={onRegister}
                >
                  Register Student
                </button>
              </>
            )}
          </>
        ) : loggingIn && !student ? (
          <p className="registration-intro">Opening SmartLib for this student...</p>
        ) : student ? (
          <StudentAccessCard
            student={student}
            accessUrl={`${APP_BASE_URL}/student-access/${encodeURIComponent(accessToken)}`}
          />
        ) : (
          <p className="registration-intro">Checking student access...</p>
        )}
        <a className="registration-signin-link" href="/">
          Open SmartLib
        </a>
      </div>
    </main>
  )
}

export default function App() {
  const [student, setStudent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('smartlib_student')) || null
    } catch {
      return null
    }
  })
  const [appPath, setAppPath] = useState(window.location.pathname)
  const isSharedScanEntry = /^\/scan\/?$/.test(appPath)
  const [tab, setTab] = useState('Home')
  const [mobileMenu, setMobileMenu] = useState(false)

  const [books, setBooks] = useState([])
  const [students, setStudents] = useState([])
  const [loans, setLoans] = useState([])
  const [dashboard, setDashboard] = useState({})
  const [savedComparisons, setSavedComparisons] = useState([])

  const [search, setSearch] = useState('')
  const [issueBookSearch, setIssueBookSearch] = useState('')
  const [studentSearch, setStudentSearch] = useState('')
  const [primaryBookId, setPrimaryBookId] = useState('')
  const [recommendedBookId, setRecommendedBookId] = useState('')
  const [comparisonRequested, setComparisonRequested] = useState(false)
  const [comparisonMetadata, setComparisonMetadata] = useState({})
  const [category, setCategory] = useState('All')
  const [selectedBook, setSelectedBook] = useState(null)

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [bookForm, setBookForm] = useState({
    title: '', author: '', category: 'Programming', total_copies: 1
  })

  const [studentForm, setStudentForm] = useState({
    name: '', usn: '', department: 'Computer Science'
  })

  const [loanForm, setLoanForm] = useState({
    book_id: '', student_id: '', quantity: 1
  })
  const [issueConfirmation, setIssueConfirmation] = useState(null)

  useEffect(() => {
    const handlePopState = () => setAppPath(window.location.pathname)
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  function navigateTo(path) {
    window.history.pushState({}, '', path)
    setAppPath(path)
  }

  function loginStudent(nextStudent) {
    setStudent(nextStudent)
    localStorage.setItem('smartlib_student', JSON.stringify(nextStudent))
  }

  const nav = [
    ['Home', Home],
    ['Dashboard', LayoutDashboard],
    ['Books', BookOpen],
    ['Students', Users],
    ['Issue Book', ArrowLeftRight],
    ['Loans', Library],
    ['Search & Compare', Search]
  ]

  async function load() {
    try {
      const [bookData, studentData, loanData, dashData] =
        await Promise.all([
          request('/api/books'),
          request('/api/students'),
          request('/api/loans'),
          request('/api/dashboard')
        ])

      setBooks(bookData)
      setStudents(studentData)
      setLoans(loanData)
      setDashboard(dashData)

      try {
        const comparisonData = await request(
          `/api/students/${student.id}/comparisons`
        )
        setSavedComparisons(comparisonData)
      } catch (err) {
        setError(err.message || 'Unable to load saved comparisons.')
      }
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    if (student && !isSharedScanEntry) load()
  }, [student, isSharedScanEntry])

  async function act(callback) {
    setError('')
    setMessage('')
    setBusy(true)

    try {
      await callback()
      await load()
    } catch (err) {
      setError(err.message || 'Action failed')
    } finally {
      setBusy(false)
    }
  }

  function selectPrimaryBook(book) {
    setPrimaryBookId(String(book.id))
    setRecommendedBookId('')
    setComparisonRequested(false)
  }

  function compareRecommendation(book) {
    setRecommendedBookId(String(book.id))
    setComparisonRequested(true)
  }

  function saveCurrentComparison() {
    if (!student || !primaryBookId || !recommendedBookId) return

    act(async () => {
      await request(`/api/students/${student.id}/comparisons`, {
        method: 'POST',
        body: JSON.stringify({
          book_id: Number(primaryBookId),
          recommended_book_id: Number(recommendedBookId)
        })
      })
      setMessage('Comparison saved to your account.')
    })
  }

  function deleteSavedComparison(comparison) {
    act(async () => {
      await request(
        `/api/students/${student.id}/comparisons/${comparison.id}`,
        { method: 'DELETE' }
      )
      setMessage('Saved comparison removed.')
    })
  }

  function restoreSavedComparison(comparison) {
    setPrimaryBookId(String(comparison.book_id))
    setRecommendedBookId(String(comparison.recommended_book_id))
    setComparisonRequested(true)
    setTab('Search & Compare')
  }

  function selectBookForIssue(book) {
    if (!book || !student) return
    setError('')
    setMessage('')
    setIssueConfirmation(null)
    selectPrimaryBook(book)
    setLoanForm({
      book_id: String(book.id),
      student_id: String(student.id),
      quantity: 1
    })
    setSelectedBook(null)
    setTab('Issue Book')
  }

  function bookNow() {
    if (!selectedBook) return
    selectBookForIssue(selectedBook)
  }

  function logout() {
    setStudent(null)
    localStorage.removeItem('smartlib_student')
    setTab('Home')
    setSelectedBook(null)
    setPrimaryBookId('')
    setRecommendedBookId('')
    setSavedComparisons([])
    setComparisonRequested(false)
    setIssueBookSearch('')
    setLoanForm({ book_id: '', student_id: '', quantity: 1 })
    setIssueConfirmation(null)
    setMessage('')
    setError('')
  }

  const filteredBooks = useMemo(() => {
    return books.filter(book => {
      const term = search.toLowerCase()
      const matchesSearch =
        book.title?.toLowerCase().includes(term) ||
        book.author?.toLowerCase().includes(term) ||
        book.category?.toLowerCase().includes(term)

      const matchesCategory =
        category === 'All' ||
        book.category?.toLowerCase() === category.toLowerCase()

      return matchesSearch && matchesCategory
    })
  }, [books, search, category])

  const issueBookMatches = useMemo(() => {
    const term = issueBookSearch.trim().toLowerCase()
    return books.filter(book =>
      book.title.toLowerCase().includes(term) ||
      book.author.toLowerCase().includes(term) ||
      book.category.toLowerCase().includes(term)
    )
  }, [books, issueBookSearch])

  const primaryBook = books.find(book => String(book.id) === primaryBookId)
  const recommendations = primaryBook
    ? getBookRecommendations(primaryBook, books)
    : []
  const comparedBooks = [
    primaryBook,
    books.find(book => String(book.id) === recommendedBookId)
  ]

  useEffect(() => {
    let active = true
    setComparisonMetadata({})

    if (!comparisonRequested || comparedBooks.some(book => !book)) {
      return () => { active = false }
    }

    Promise.all(comparedBooks.map(async book => [
      book.id,
      await getBookInfo(book)
    ])).then(results => {
      if (!active) return
      setComparisonMetadata(Object.fromEntries(results.map(([id, result]) => [
        id,
        result?.exactMatch ? result.volumeInfo : null
      ])))
    })

    return () => { active = false }
  }, [books, primaryBookId, recommendedBookId, comparisonRequested])

  const categories = [
    'All', 'Programming', 'AI', 'Cloud Computing',
    'Mathematics', 'Fiction', 'General Knowledge'
  ]
  const activeLoans = useMemo(
    () => loans.filter(loan => !loan.returned_at),
    [loans]
  )
  const studentAnalytics = useMemo(() => {
    const records = new Map(students.map(record => [
      record.id,
      { activeLoans: 0, totalLoans: 0, unpaidFines: 0 }
    ]))

    loans.forEach(loan => {
      const record = records.get(loan.student_id)
      if (!record) return
      record.totalLoans += 1
      if (!loan.returned_at) record.activeLoans += 1
      if (loan.fine_status === 'Unpaid' && loan.fine_amount > 0) {
        record.unpaidFines += loan.fine_amount
      }
    })

    const borrowers = [...records.values()].filter(record => record.activeLoans > 0).length
    const studentsWithFines = [...records.values()].filter(record => record.unpaidFines > 0).length
    const activeWithoutFines = [...records.values()].filter(
      record => record.activeLoans > 0 && record.unpaidFines === 0
    ).length
    const noActiveLoansOrFines = students.length - studentsWithFines - activeWithoutFines
    const pendingFineAmount = [...records.values()].reduce(
      (total, record) => total + record.unpaidFines,
      0
    )
    return {
      records,
      borrowers,
      studentsWithFines,
      activeWithoutFines,
      noActiveLoansOrFines,
      pendingFineAmount
    }
  }, [students, loans])
  const overdueLoans = useMemo(
    () => activeLoans.filter(loan => loan.overdue_days > 0),
    [activeLoans]
  )
  const studentAlerts = useMemo(() => {
    const now = Date.now()
    const dueSoonLimit = now + 48 * 60 * 60 * 1000
    const recentReturnLimit = now - 14 * 24 * 60 * 60 * 1000

    return loans.flatMap(loan => {
      if (!loan.returned_at && loan.overdue_days > 0) {
        return [{ ...loan, alertType: 'overdue', alertDate: loan.due_date }]
      }

      const dueTime = loan.due_date ? new Date(loan.due_date).getTime() : NaN
      if (!loan.returned_at && dueTime >= now && dueTime <= dueSoonLimit) {
        return [{ ...loan, alertType: 'due-soon', alertDate: loan.due_date }]
      }

      const returnedTime = loan.returned_at ? new Date(loan.returned_at).getTime() : NaN
      if (returnedTime >= recentReturnLimit) {
        return [{ ...loan, alertType: 'returned', alertDate: loan.returned_at }]
      }
      return []
    }).sort((first, second) => {
      const priority = { overdue: 0, 'due-soon': 1, returned: 2 }
      return priority[first.alertType] - priority[second.alertType] ||
        new Date(second.alertDate).getTime() - new Date(first.alertDate).getTime()
    }).slice(0, 4)
  }, [loans])
  const filteredStudents = useMemo(() => {
    const term = studentSearch.trim().toLowerCase()
    return students
      .filter(record =>
        !term ||
        record.name?.toLowerCase().includes(term) ||
        record.usn?.toLowerCase().includes(term) ||
        record.department?.toLowerCase().includes(term)
      )
      .map(record => ({
        ...record,
        ...studentAnalytics.records.get(record.id)
      }))
  }, [students, studentSearch, studentAnalytics])
  const selectedIssueBook = books.find(
    book => String(book.id) === loanForm.book_id
  )
  const selectedIssueStudent = students.find(
    record => String(record.id) === loanForm.student_id
  ) || (
    String(student?.id) === loanForm.student_id
      ? student
      : null
  )
  const selectedStudentActiveLoans = selectedIssueStudent
    ? activeLoans.filter(loan => loan.student_id === selectedIssueStudent.id).length
    : 0
  const issueQuantityLimit = selectedIssueBook
    ? Math.max(0, Math.min(
        5,
        selectedIssueBook.available_copies,
        selectedIssueStudent ? 5 - selectedStudentActiveLoans : 5
      ))
    : 0
  const popularBooks = useMemo(() => books
    .map(book => ({
      ...book,
      borrowCount: loans.filter(loan => loan.book_id === book.id).length
    }))
    .filter(book => book.borrowCount > 0)
    .sort((first, second) => second.borrowCount - first.borrowCount)
    .slice(0, 3), [books, loans])
  const recentStudents = students.slice(0, 5)
  const recentLoans = [...loans]
    .sort((first, second) =>
      new Date(second.issued_at).getTime() - new Date(first.issued_at).getTime()
    )
    .slice(0, 4)
  const leftComparedBook = comparedBooks[0]
  const rightComparedBook = comparedBooks[1]
  const leftMetadata = leftComparedBook
    ? comparisonMetadata[leftComparedBook.id]
    : null
  const rightMetadata = rightComparedBook
    ? comparisonMetadata[rightComparedBook.id]
    : null
  const isComparisonSaved = Boolean(
    leftComparedBook &&
    rightComparedBook &&
    savedComparisons.some(comparison =>
      comparison.book_id === leftComparedBook.id &&
      comparison.recommended_book_id === rightComparedBook.id
    )
  )
  const leftYear = leftMetadata?.publishedDate?.match(/\d{4}/)?.[0]
  const rightYear = rightMetadata?.publishedDate?.match(/\d{4}/)?.[0]
  const comparisonInsights = leftComparedBook && rightComparedBook ? [
    leftComparedBook.category === rightComparedBook.category
      ? `Both books are categorized as ${leftComparedBook.category}.`
      : `The books cover different categories: ${leftComparedBook.category} and ${rightComparedBook.category}.`,
    leftComparedBook.author === rightComparedBook.author
      ? `Both books are by ${leftComparedBook.author}.`
      : `Compare the authors: ${leftComparedBook.author} and ${rightComparedBook.author}.`,
    leftComparedBook.available_copies === rightComparedBook.available_copies
      ? `Both titles have ${leftComparedBook.available_copies} available copies.`
      : `${leftComparedBook.available_copies > rightComparedBook.available_copies
          ? leftComparedBook.title
          : rightComparedBook.title} has more copies available.`
  ] : []
  if (leftYear && rightYear && leftYear !== rightYear) {
    comparisonInsights.push(
      `${Number(leftYear) > Number(rightYear) ? leftComparedBook.title : rightComparedBook.title} has the newer listed publication year.`
    )
  }

  const accessMatch = appPath.match(/^\/student-access\/([^/]+)\/?$/)
  if (accessMatch) {
    return (
      <StudentAccessScreen
        accessToken={decodeURIComponent(accessMatch[1])}
        onContinue={scannedStudent => {
          loginStudent(scannedStudent)
          navigateTo('/')
        }}
        onRegister={() => navigateTo('/register')}
      />
    )
  }

  if (/^\/register\/?$/.test(appPath)) {
    return (
      <StudentRegistrationScreen
        onBack={() => navigateTo('/')}
        onContinue={registeredStudent => {
          loginStudent(registeredStudent)
          navigateTo('/')
        }}
      />
    )
  }

  if (!student || isSharedScanEntry) {
    return (
      <WelcomeScreen
        onEnter={enteredStudent => {
          loginStudent(enteredStudent)
          if (isSharedScanEntry) navigateTo('/')
        }}
        onRegister={() => navigateTo('/register')}
      />
    )
  }

  return (
    <div className="app">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon"><BookOpen size={24} /></div>
          <div>
            <b>SmartLib AI</b>
            <small>SMART LIBRARY SYSTEM</small>
          </div>
          <button className="mobile-close" onClick={() => setMobileMenu(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="nav-label">LIBRARY MENU</div>

        {nav.map(([name, Icon]) => (
          <button
            key={name}
            className={'nav ' + (tab === name ? 'active' : '')}
            onClick={() => {
              setTab(name)
              setMobileMenu(false)
              setSelectedBook(null)
            }}
          >
            <Icon size={18} />
            {name}
          </button>
        ))}

        <div className="side-bottom">
          <div className="student-mini">
            <div className="avatar">{student.name?.charAt(0)?.toUpperCase()}</div>
            <div>
              <b>{student.name}</b>
              <small>{student.usn}</small>
            </div>
          </div>
          <button className="logout-button" onClick={logout}>
            <LogOut size={17} /> Exit workspace
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="top-header">
          <button className="mobile-menu-button" onClick={() => setMobileMenu(true)}>
            <Menu size={22} />
          </button>
          <div>
            <div className="eyebrow">SMART LIBRARY MANAGEMENT</div>
            <h1>{selectedBook ? 'Book Details' : tab === 'Home' ? 'Digital Library' : tab}</h1>
          </div>
          <button className="refresh" onClick={load}>
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        {message && <div className="notice success">{message}</div>}
        {error && <div className="notice error">{error}</div>}

        {selectedBook ? (
          <BookDetails
            book={selectedBook}
            busy={busy}
            onBack={() => setSelectedBook(null)}
            onBookNow={bookNow}
          />
        ) : (
          <>
        {tab === 'Home' && (
  <section className="opac-page">
    <div className="opac-welcome">
      <span className="eyebrow">WELCOME, {student.name?.toUpperCase()}</span>
      <h2>Search the library catalog</h2>
      <p>Find a book, view its details, and check availability.</p>
    </div>
    {student.access_token && (
      <div className="homepage-access-qr">
        <div>
          <strong>Your Library QR</strong>
          <span>{student.usn}</span>
          <small>Scan to open this student workspace</small>
        </div>
        <QRCodeSVG
          value={`${APP_BASE_URL}/student-access/${encodeURIComponent(student.access_token)}`}
          size={112}
          level="M"
          includeMargin
        />
      </div>
    )}
    <BookSearch
      books={filteredBooks}
      search={search}
      onSearchChange={setSearch}
      onSelectBook={setSelectedBook}
    />
  </section>
)}

        {tab === 'Dashboard' && (
          <section className="content-section dashboard-page">
            <div className="dashboard-welcome-banner">
              <div>
                <span className="dashboard-greeting">LIBRARY OVERVIEW</span>
                <h2>Welcome back, {student.name}!</h2>
                <p>Here’s what’s happening in your library today.</p>
              </div>
              <div className="dashboard-welcome-art" aria-hidden="true">
                <BookOpen size={54} />
              </div>
            </div>

            <div className="dashboard-stats-grid">
              <article className="dashboard-stat dashboard-stat-blue">
                <div className="dashboard-stat-icon"><Users size={22} /></div>
                <div>
                  <span>Registered Students</span>
                  <strong>{dashboard.students ?? students.length}</strong>
                  <small>Student records</small>
                </div>
              </article>
              <article className="dashboard-stat dashboard-stat-purple">
                <div className="dashboard-stat-icon"><BookOpen size={22} /></div>
                <div>
                  <span>Total Books</span>
                  <strong>{dashboard.total_copies ?? 0}</strong>
                  <small>{dashboard.titles ?? books.length} titles in catalogue</small>
                </div>
              </article>
              <article className="dashboard-stat dashboard-stat-green">
                <div className="dashboard-stat-icon"><ArrowLeftRight size={22} /></div>
                <div>
                  <span>Borrowed Books</span>
                  <strong>{dashboard.active_loans ?? activeLoans.length}</strong>
                  <small>Currently on loan</small>
                </div>
              </article>
              <article className="dashboard-stat dashboard-stat-orange">
                <div className="dashboard-stat-icon"><CheckCircle size={22} /></div>
                <div>
                  <span>Available Copies</span>
                  <strong>{dashboard.available_copies ?? 0}</strong>
                  <small>Ready to borrow</small>
                </div>
              </article>
            </div>

            <div className="dashboard-primary-grid">
              <section className="dashboard-panel dashboard-activity-panel">
                <div className="dashboard-panel-heading">
                  <h2><Activity size={18} /> Library Activity Overview</h2>
                  <span>Last 6 months</span>
                </div>
                <DashboardActivityChart loans={loans} books={books} students={students} />
              </section>

              <section className="dashboard-panel dashboard-popular-panel">
                <div className="dashboard-panel-heading">
                  <h2><Star size={18} /> Popular Books</h2>
                  <button type="button" onClick={() => setTab('Books')}>View all <ChevronRight size={14} /></button>
                </div>
                {popularBooks.length ? (
                  <ol className="popular-book-list">
                    {popularBooks.map((book, index) => {
                      const highestCount = popularBooks[0].borrowCount
                      return (
                        <li key={book.id}>
                          <span className="popular-book-rank">{index + 1}</span>
                          <div className="popular-book-cover"><BookCover book={book} /></div>
                          <div className="popular-book-info">
                            <strong>{book.title}</strong>
                            <small>{book.borrowCount} {book.borrowCount === 1 ? 'borrow' : 'borrows'}</small>
                            <span className="popular-book-bar"><i style={{ width: `${book.borrowCount / highestCount * 100}%` }} /></span>
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                ) : (
                  <p className="dashboard-empty">Book popularity will appear after the first loan.</p>
                )}
              </section>
            </div>

            <div className="dashboard-lower-grid">
              <section className="dashboard-panel dashboard-table-panel">
                <div className="dashboard-panel-heading">
                  <h2><Users size={18} /> Registered Students</h2>
                  <button type="button" onClick={() => setTab('Students')}>View all <ChevronRight size={14} /></button>
                </div>
                <div className="dashboard-table-scroll">
                  <table className="dashboard-table">
                    <thead>
                      <tr><th>#</th><th>Student Name</th><th>Department</th><th>Roll Number</th></tr>
                    </thead>
                    <tbody>
                      {recentStudents.length ? recentStudents.map((record, index) => (
                        <tr key={record.id}>
                          <td>{index + 1}</td>
                          <td>{record.name}</td>
                          <td>{record.department}</td>
                          <td>{record.usn || '—'}</td>
                        </tr>
                      )) : (
                        <tr><td colSpan="4" className="dashboard-empty">No students registered yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="dashboard-panel dashboard-table-panel">
                <div className="dashboard-panel-heading">
                  <h2><BookOpen size={18} /> Currently Borrowed Books</h2>
                  <button type="button" onClick={() => setTab('Loans')}>View all <ChevronRight size={14} /></button>
                </div>
                <div className="dashboard-table-scroll">
                  <table className="dashboard-table">
                    <thead>
                      <tr><th>Student Name</th><th>Book Title</th><th>Issue Date</th><th>Due Date</th></tr>
                    </thead>
                    <tbody>
                      {activeLoans.slice(0, 5).length ? activeLoans.slice(0, 5).map(loan => (
                        <tr key={loan.id}>
                          <td>{loan.student_name}</td>
                          <td>{loan.book_title}</td>
                          <td>{formatDashboardDate(loan.issued_at)}</td>
                          <td>{formatDashboardDate(loan.due_date)}</td>
                        </tr>
                      )) : (
                        <tr><td colSpan="4" className="dashboard-empty">No books are currently borrowed.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="dashboard-panel dashboard-recent-panel">
                <div className="dashboard-panel-heading">
                  <h2><Clock size={18} /> Recent Activity</h2>
                  <button type="button" onClick={() => setTab('Loans')}>View all <ChevronRight size={14} /></button>
                </div>
                {recentLoans.length ? (
                  <ul className="dashboard-activity-list">
                    {recentLoans.map(loan => (
                      <li key={loan.id} className={loan.returned_at ? 'activity-returned' : 'activity-borrowed'}>
                        <span className="dashboard-activity-icon">
                          {loan.returned_at ? <CheckCircle size={16} /> : <BookOpen size={16} />}
                        </span>
                        <div>
                          <strong>{loan.student_name} {loan.returned_at ? 'returned' : 'borrowed'}</strong>
                          <span>{loan.book_title}</span>
                          <small>{formatDashboardDate(loan.returned_at || loan.issued_at)}</small>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="dashboard-empty">No library activity yet.</p>
                )}
              </section>
            </div>
          </section>
        )}

        {false && tab === 'Loans' && (
  <section className="content-section">
    <div className="books-page-header">
      <div>
        <h1>Borrowing Records</h1>
        <p className="muted">Track issued and returned library books.</p>
      </div>
      <span className="book-count">{loans.length} records</span>
    </div>

    <div className="stats-grid">
      <div className="stat-card">
        <Clock />
        <span>Total Loans</span>
        <h2>{loans.length}</h2>
      </div>

      <div className="stat-card">
        <ArrowLeftRight />
        <span>Active Loans</span>
        <h2>{loans.filter(l => !l.returned_at).length}</h2>
      </div>

      <div className="stat-card">
        <CheckCircle />
        <span>Returned Books</span>
        <h2>{loans.filter(l => l.returned_at).length}</h2>
      </div>
    </div>

    <p className="muted fine-policy">
      A fine of ₹5 per day applies from the day after a book is due.
    </p>

    <div className="panel">
      <h2>Loan History</h2>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Book</th>
              <th>Student</th>
              <th>Issue Date</th>
              <th>Due Date</th>
              <th>Status</th>
              <th>Fine (₹5/day late)</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {loans.map(loan => (
              <tr key={loan.id}>
                <td>{loan.book_title || loan.book?.title || loan.book_id}</td>
                <td>{loan.student_name || loan.student?.name || loan.student_id}</td>
                <td>
                  {loan.issued_at
                    ? new Date(loan.issued_at).toLocaleDateString()
                    : '-'}
                </td>
                <td>
                  {loan.due_date
                    ? new Date(loan.due_date).toLocaleDateString()
                    : '-'}
                </td>
                <td>
                  <span className={loan.returned_at ? 'available' : 'unavailable'}>
                    {loan.returned_at ? 'Returned' : 'Active'}
                  </span>
                </td>
                <td>
                  ₹{loan.fine_amount ?? 0}
                  {loan.overdue_days > 0 && (
                    <small className="fine-overdue">
                      {loan.overdue_days} overdue {loan.overdue_days === 1 ? 'day' : 'days'}
                    </small>
                  )}
                  {loan.fine_status === 'Unpaid' && (
                    <small className="fine-status">Unpaid</small>
                  )}
                </td>
                <td>
                  {!loan.returned_at && (
                    <button
                      className="small-button"
                      onClick={() => act(async () => {
                        const result = await request(`/api/loans/${loan.id}/return`, {
                          method: 'POST'
                        })
                        setMessage(result.fine_amount > 0
                          ? `Book returned. Fine due: ₹${result.fine_amount}.`
                          : 'Book returned on time. No fine is due.')
                      })}
                    >
                      Return
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {loans.length === 0 && (
          <p className="empty">No borrowing records yet.</p>
        )}
      </div>
    </div>
  </section>
)}

{tab === 'Books' && (
  <section className="content-section">
    <div className="books-page-header">
      <div>
        <h1>Book Collection</h1>
        <p className="muted">Manage and explore your library books.</p>
      </div>
      <span className="book-count">{books.length} books</span>
    </div>

    <div className="panel">
      <h2><Plus size={20} /> Add a New Book</h2>

      <form className="form-grid" onSubmit={e => {
        e.preventDefault()
        act(async () => {
          await request('/api/books', {
            method: 'POST',
            body: JSON.stringify({
              ...bookForm,
              total_copies: Number(bookForm.total_copies)
            })
          })
          setBookForm({
            title: '', author: '', category: 'Programming',
            total_copies: 1
          })
          setMessage('Book added successfully!')
        })
      }}>
        <input
          placeholder="Book title"
          value={bookForm.title}
          onChange={e => setBookForm({ ...bookForm, title: e.target.value })}
          required
        />

        <input
          placeholder="Author"
          value={bookForm.author}
          onChange={e => setBookForm({ ...bookForm, author: e.target.value })}
          required
        />

        <select
          value={bookForm.category}
          onChange={e => setBookForm({ ...bookForm, category: e.target.value })}
        >
          {categories.filter(c => c !== 'All').map(c => (
            <option key={c}>{c}</option>
          ))}
        </select>

        <input
          type="number"
          min="1"
          placeholder="Total copies"
          value={bookForm.total_copies}
          onChange={e => setBookForm({
            ...bookForm, total_copies: e.target.value
          })}
          required
        />

        <button className="primary-button" type="submit" disabled={busy}>
          <Plus size={17} /> Add Book
        </button>
      </form>
    </div>

    <div className="panel books-catalog-panel">
      <div className="section-heading">
        <div>
          <h2>Explore Books</h2>
          <p className="muted">Find books by title, author or category.</p>
        </div>
        <span className="book-count">{filteredBooks.length} results</span>
      </div>

      <div className="search-box">
        <Search size={18} />
        <input
          placeholder="Search books, authors or categories..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="book-grid catalog-book-grid">
        {filteredBooks.length > 0 ? (
          filteredBooks.map(book => (
            <article className="book-card catalog-book-card" key={book.id}>
              <button
                type="button"
                className="catalog-cover-button"
                onClick={() => setSelectedBook(book)}
                aria-label={`View details for ${book.title}`}
              >
                <BookCover book={book} />
              </button>

              <div className="book-card-info">
                <span className={`catalog-book-stock ${book.available_copies > 0 ? 'available' : 'unavailable'}`}>
                  <i />
                  {book.available_copies > 0
                    ? `${book.available_copies} available`
                    : 'Currently unavailable'}
                </span>

                <div className="catalog-book-actions">
                  <button
                    className="small-button"
                    onClick={() => setSelectedBook(book)}
                  >
                    View Details
                  </button>

                  <button
                    className="delete-button"
                    aria-label={`Delete ${book.title}`}
                    onClick={() => {
                      if (window.confirm(`Delete "${book.title}"?`)) {
                        act(async () => {
                          await request(`/api/books/${book.id}`, {
                            method: 'DELETE'
                          })
                          setMessage('Book deleted.')
                        })
                      }
                    }}
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                </div>
              </div>
            </article>
          ))
        ) : (
          <p className="muted">No books found. Try another search.</p>
        )}
      </div>
    </div>
  </section>
)}



        
        {tab === 'Students' && (
          <section className="content-section student-management-page">
            <div className="student-management-banner">
              <div>
                <span>STUDENT OVERVIEW</span>
                <h2><Users size={27} /> Student Management</h2>
                <p>Track student activity, borrowed books and dues.</p>
              </div>
              <div className="student-live-status"><i /> Live data</div>
            </div>

            <div className="student-summary-stats">
              <article className="student-summary-card student-summary-blue">
                <div className="student-summary-icon"><Users size={23} /></div>
                <div><strong>{students.length}</strong><span>Registered Students</span></div>
              </article>
              <article className="student-summary-card student-summary-green">
                <div className="student-summary-icon"><BookOpen size={23} /></div>
                <div><strong>{studentAnalytics.borrowers}</strong><span>Active Borrowers</span></div>
              </article>
              <article className="student-summary-card student-summary-red">
                <div className="student-summary-icon"><Clock size={23} /></div>
                <div><strong>{overdueLoans.length}</strong><span>Overdue Books</span></div>
              </article>
              <article className="student-summary-card student-summary-purple">
                <div className="student-summary-icon"><CheckCircle size={23} /></div>
                <div>
                  <strong>₹{studentAnalytics.pendingFineAmount}</strong>
                  <span>Pending Fines</span>
                </div>
              </article>
            </div>

            <div className="student-analysis-grid">
              <section className="student-analysis-panel student-alerts-panel">
                <div className="student-panel-heading">
                  <h3><Clock size={18} /> Overdue &amp; Return Alerts</h3>
                  <button type="button" onClick={() => setTab('Loans')}>
                    View all <ChevronRight size={14} />
                  </button>
                </div>
                {studentAlerts.length ? (
                  <ul className="student-alert-list">
                    {studentAlerts.map(alert => (
                      <li className={`student-alert-row alert-${alert.alertType}`} key={`${alert.id}-${alert.alertType}`}>
                        <span className="student-alert-avatar">
                          {alert.student_name?.charAt(0)?.toUpperCase() || <Users size={18} />}
                        </span>
                        <div className="student-alert-details">
                          <strong>{alert.student_name}</strong>
                          <span>{alert.book_title}</span>
                          <small>
                            {alert.alertType === 'returned' ? 'Returned: ' : 'Due: '}
                            {formatDashboardDate(alert.alertDate)}
                          </small>
                        </div>
                        <span className="student-alert-status">
                          {alert.alertType === 'due-soon' ? 'Due soon' : alert.alertType}
                        </span>
                        <strong className="student-alert-fine">
                          {alert.fine_amount > 0 ? `₹${alert.fine_amount}` : alert.alertType === 'returned' ? 'Nil' : '—'}
                        </strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="student-analysis-empty">No overdue, due-soon or recent return alerts.</p>
                )}
              </section>

              <section className="student-analysis-panel student-statistics-panel">
                <div className="student-panel-heading">
                  <h3><Activity size={18} /> Student Statistics</h3>
                </div>
                <div className="student-statistics-content">
                  <div
                    className="student-fine-donut"
                    style={{
                      '--fine-angle': `${students.length ? studentAnalytics.studentsWithFines / students.length * 360 : 0}deg`,
                      '--active-angle': `${students.length ? (studentAnalytics.studentsWithFines + studentAnalytics.activeWithoutFines) / students.length * 360 : 0}deg`
                    }}
                    role="img"
                    aria-label={`${studentAnalytics.studentsWithFines} students with unpaid fines, ${studentAnalytics.activeWithoutFines} borrowing without fines, ${studentAnalytics.noActiveLoansOrFines} with no active loans or fines`}
                  >
                    <div><strong>{students.length}</strong><span>Students</span></div>
                  </div>
                  <ul className="student-statistics-legend">
                    <li><i className="legend-fines" /><span>With fine</span><strong>{studentAnalytics.studentsWithFines}</strong></li>
                    <li><i className="legend-active" /><span>Borrowing, no fine</span><strong>{studentAnalytics.activeWithoutFines}</strong></li>
                    <li><i className="legend-clear" /><span>No active loans</span><strong>{studentAnalytics.noActiveLoansOrFines}</strong></li>
                  </ul>
                </div>
                <div className="student-trend-heading">
                  <strong>Borrowing Trend</strong>
                  <span>Books issued per month</span>
                </div>
                <StudentBorrowingTrendChart loans={loans} />
              </section>
            </div>

            <details className="student-register-panel">
              <summary><Plus size={18} /> Register a Student</summary>
              <form className="form-grid" onSubmit={e => {
                e.preventDefault()
                act(async () => {
                  await request('/api/students', {
                    method: 'POST',
                    body: JSON.stringify(studentForm)
                  })
                  setStudentForm({
                    name: '', usn: '',
                    department: 'Computer Science'
                  })
                  setMessage('Student registered successfully!')
                })
              }}>
                <input
                  placeholder="Student name"
                  value={studentForm.name}
                  onChange={e => setStudentForm({
                    ...studentForm, name: e.target.value
                  })}
                  required
                />
                <input
                  placeholder="USN"
                  value={studentForm.usn}
                  onChange={e => setStudentForm({
                    ...studentForm, usn: e.target.value
                  })}
                  required
                />
                <input
                  placeholder="Department"
                  value={studentForm.department}
                  onChange={e => setStudentForm({
                    ...studentForm, department: e.target.value
                  })}
                  required
                />
                <button className="primary-button" type="submit" disabled={busy}>
                  <Plus size={17} /> Register Student
                </button>
              </form>
            </details>

            <section className="student-analysis-panel student-records-panel">
              <div className="student-panel-heading">
                <div>
                  <h3><Users size={18} /> Registered Students</h3>
                  <p>Student records and borrowing activity.</p>
                </div>
                <span className="student-record-count">{filteredStudents.length} records</span>
              </div>
              <label className="student-search-box">
                <Search size={17} />
                <input
                  type="search"
                  placeholder="Search students by name or USN..."
                  value={studentSearch}
                  onChange={event => setStudentSearch(event.target.value)}
                />
              </label>
              <div className="student-table-scroll">
                <table className="student-record-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Name</th>
                      <th>USN</th>
                      <th>Department</th>
                      <th>Books Borrowed</th>
                      <th>Registration Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.length ? filteredStudents.map((record, index) => (
                      <tr key={record.id}>
                        <td>{index + 1}</td>
                        <td><strong>{record.name}</strong></td>
                        <td>{record.usn || '—'}</td>
                        <td>{record.department}</td>
                        <td><span className="student-borrowed-count">{record.activeLoans}</span></td>
                        <td>{record.registered_at ? formatDashboardDate(record.registered_at) : '—'}</td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="6" className="student-analysis-empty">
                          {studentSearch ? 'No students match your search.' : 'No students registered yet.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
)}
       {tab === 'Issue Book' && (
          <section className="content-section issue-book-page">
            <div className="books-page-header">
              <div>
                <h1>Issue Book</h1>
                <p className="muted">Confirm the selected book and copy quantity for your account.</p>
              </div>
            </div>

            {issueConfirmation ? (
              <section className="issue-confirmation-card" role="status" aria-live="polite">
                <div className="issue-confirmation-icon"><CheckCircle size={34} /></div>
                <span className="issue-confirmation-kicker">CONFIRMED</span>
                <h2>Book issued successfully!</h2>
                <div className="issue-confirmation-book">
                  <div className="issue-selected-cover">
                    <BookCover book={issueConfirmation.book} />
                  </div>
                  <div>
                    <h3>{issueConfirmation.book.title}</h3>
                    <p>{issueConfirmation.quantity} {issueConfirmation.quantity === 1 ? 'copy' : 'copies'} issued to {issueConfirmation.student.name}.</p>
                    <small>Due date: {formatDashboardDate(issueConfirmation.dueDate)}</small>
                  </div>
                </div>
                <button
                  type="button"
                  className="issue-confirm-button"
                  onClick={() => {
                    setIssueConfirmation(null)
                    setTab('Home')
                  }}
                >
                  Browse more books
                </button>
              </section>
            ) : selectedIssueBook && selectedIssueStudent ? (
              <div className="issue-workspace">
                <section className="issue-book-card">
                  <div className="issue-book-card-heading">
                    <span className="issue-book-heading-icon"><BookOpen size={22} /></span>
                    <div>
                      <h2>Issue a Book</h2>
                      <p>Issuing to {selectedIssueStudent.name} ({selectedIssueStudent.usn || 'student'}).</p>
                    </div>
                  </div>

                  <form className="issue-book-form" onSubmit={event => {
                    event.preventDefault()
                    const quantity = Number(loanForm.quantity)
                    const bookToIssue = selectedIssueBook
                    const studentToIssue = selectedIssueStudent
                    act(async () => {
                      const result = await request('/api/loans', {
                        method: 'POST',
                        body: JSON.stringify({
                          book_id: bookToIssue.id,
                          student_id: studentToIssue.id,
                          quantity
                        })
                      })
                      setLoanForm({ book_id: '', student_id: '', quantity: 1 })
                      setIssueConfirmation({
                        book: bookToIssue,
                        student: studentToIssue,
                        quantity,
                        dueDate: result.due_date
                      })
                    })
                  }}>
                    <div className="issue-selected-book">
                      <div className="issue-selected-cover">
                        <BookCover book={selectedIssueBook} />
                      </div>
                      <div className="issue-selected-details">
                        <span className="issue-selected-kicker">SELECTED BOOK</span>
                        <h3>{selectedIssueBook.title}</h3>
                        <p><Users size={14} /> Author: {selectedIssueBook.author}</p>
                        <p><Library size={14} /> Category: {selectedIssueBook.category || 'General'}</p>
                        <p><BookOpen size={14} /> Accession No: {selectedIssueBook.id}</p>
                        <p className="issue-selected-availability">
                          <CheckCircle size={14} /> Available: {selectedIssueBook.available_copies} copies
                        </p>
                      </div>

                      <div className="issue-quantity-panel">
                        <h3><Library size={17} /> Quantity to issue</h3>
                        <div className="issue-quantity-control">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            disabled={loanForm.quantity <= 1}
                            onClick={() => setLoanForm({
                              ...loanForm,
                              quantity: Math.max(1, loanForm.quantity - 1)
                            })}
                          >
                            <Minus size={16} />
                          </button>
                          <input
                            type="number"
                            min="1"
                            max={issueQuantityLimit || 1}
                            value={loanForm.quantity}
                            aria-label="Copies to issue"
                            onChange={event => {
                              const quantity = Number(event.target.value)
                              if (Number.isInteger(quantity)) {
                                setLoanForm({
                                  ...loanForm,
                                  quantity: Math.max(1, Math.min(issueQuantityLimit || 1, quantity))
                                })
                              }
                            }}
                          />
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={issueQuantityLimit < 1 || loanForm.quantity >= issueQuantityLimit}
                            onClick={() => setLoanForm({
                              ...loanForm,
                              quantity: Math.min(issueQuantityLimit, loanForm.quantity + 1)
                            })}
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                        <p>
                          {issueQuantityLimit
                            ? `You can issue up to ${issueQuantityLimit} ${issueQuantityLimit === 1 ? 'copy' : 'copies'}.`
                            : selectedIssueBook.available_copies < 1
                              ? 'No copies of this book are currently available.'
                              : selectedIssueStudent && selectedStudentActiveLoans >= 5
                                ? `This student already has ${selectedStudentActiveLoans} active loans (maximum 5). Return a book before issuing another.`
                                : 'Select a student to check issue eligibility.'}
                        </p>
                      </div>
                    </div>

                    <div className="issue-form-actions">
                      <button
                        type="button"
                        className="issue-reset-button"
                        onClick={() => {
                          setLoanForm({ book_id: '', student_id: '', quantity: 1 })
                          setTab('Home')
                        }}
                      >
                        <Search size={15} /> Choose another book
                      </button>
                      <button
                        type="submit"
                        className="issue-confirm-button"
                        disabled={
                          busy ||
                          issueQuantityLimit < 1 ||
                          loanForm.quantity > issueQuantityLimit
                        }
                      >
                        <CheckCircle size={17} />
                        {busy ? 'Issuing...' : 'Confirm Issue'}
                      </button>
                    </div>
                  </form>
                </section>

                <aside className="issue-side-card">
                  <div className="issue-books-illustration" aria-hidden="true">
                    <span className="issue-book-stack book-stack-one" />
                    <span className="issue-book-stack book-stack-two" />
                    <span className="issue-book-stack book-stack-three" />
                    <span className="issue-success-mark"><CheckCircle size={42} /></span>
                  </div>
                  <span className="issue-side-kicker">QUICK &amp; EASY</span>
                  <h2>Ready to issue</h2>
                  <p>Your selected book is ready. Set the copy count and confirm.</p>
                  <div className="issue-side-note">
                    <CheckCircle size={16} />
                    <span>Due date is set to 7 days after issue.</span>
                  </div>
                </aside>
              </div>
            ) : (
              <section className="issue-empty-card issue-book-picker">
                <div className="issue-empty-icon"><BookOpen size={32} /></div>
                <h2>Choose a book to issue</h2>
                <p>Select a title from the catalog to issue it to your student account.</p>
                <BookSearch
                  books={issueBookMatches}
                  search={issueBookSearch}
                  onSearchChange={setIssueBookSearch}
                  onSelectBook={selectBookForIssue}
                />
              </section>
            )}
          </section>
)}
        {tab === 'Loans' && (
  <section className="content-section">
    <div className="books-page-header">
      <div>
        <h1>Borrowing Records</h1>
        <p className="muted">Track issued and returned library books.</p>
      </div>
      <span className="book-count">{loans.length} records</span>
    </div>

    <div className="stats-grid">
      <div className="stat-card">
        <Clock />
        <span>Total Loans</span>
        <h2>{loans.length}</h2>
      </div>

      <div className="stat-card">
        <ArrowLeftRight />
        <span>Active Loans</span>
        <h2>{loans.filter(l => !l.returned_at).length}</h2>
      </div>

      <div className="stat-card">
        <CheckCircle />
        <span>Returned Books</span>
        <h2>{loans.filter(l => l.returned_at).length}</h2>
      </div>
    </div>

    <p className="muted fine-policy">
      A fine of ₹5 per day applies from the day after a book is due.
    </p>

    <div className="panel">
      <h2>Loan History</h2>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Book</th>
              <th>Student</th>
              <th>Issue Date</th>
              <th>Due Date</th>
              <th>Status</th>
              <th>Fine (₹5/day late)</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {loans.map(loan => (
              <tr key={loan.id}>
                <td>{loan.book_title || loan.book?.title || loan.book_id}</td>
                <td>{loan.student_name || loan.student?.name || loan.student_id}</td>
                <td>
                  {loan.issued_at
                    ? new Date(loan.issued_at).toLocaleDateString()
                    : '-'}
                </td>
                <td>
                  {loan.due_date
                    ? new Date(loan.due_date).toLocaleDateString()
                    : '-'}
                </td>
                <td>
                  <span className={loan.returned_at ? 'available' : 'unavailable'}>
                    {loan.returned_at ? 'Returned' : 'Active'}
                  </span>
                </td>
                <td>
                  ₹{loan.fine_amount ?? 0}
                  {loan.overdue_days > 0 && (
                    <small className="fine-overdue">
                      {loan.overdue_days} overdue {loan.overdue_days === 1 ? 'day' : 'days'}
                    </small>
                  )}
                </td>
                <td>
                  {!loan.returned_at && (
                    <button
                      className="small-button"
                      onClick={() => act(async () => {
                        await request(`/api/loans/${loan.id}/return`, {
                          method: 'POST'
                        })
                        setMessage('Book returned successfully!')
                      })}
                    >
                      Return
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {loans.length === 0 && (
          <p className="empty">No borrowing records yet.</p>
        )}
      </div>
    </div>
  </section>
)}

        {tab === 'Search & Compare' && (
          <section className="compare-page">
            <header className="compare-hero">
              <div className="compare-hero-copy">
                <span>SMARTLIB CATALOG TOOLS</span>
                <h2><ArrowLeftRight size={27} /> Search &amp; Compare Books</h2>
                <p>Choose a book to get similar titles from your library catalog.</p>
              </div>
              <div className="compare-hero-note">
                <Star size={18} />
                <span>Recommendations based on your catalog</span>
              </div>
            </header>

            <div className="compare-selection-grid">
              <section className="compare-search-panel">
                <div className="compare-panel-heading">
                  <span className="compare-step">1</span>
                  <div>
                    <h3>Search and select a book</h3>
                    <p>Your selected book stays here while you compare.</p>
                  </div>
                </div>
                {primaryBook ? (
                  <article className="compare-primary-selected">
                    <div className="compare-primary-cover">
                      <BookCover book={primaryBook} />
                    </div>
                    <div className="compare-primary-info">
                      <span>SELECTED BOOK</span>
                      <h4>{primaryBook.title}</h4>
                      <p>{primaryBook.author} · {primaryBook.category}</p>
                    </div>
                    <button
                      type="button"
                      className="compare-change-book"
                      onClick={() => {
                        setPrimaryBookId('')
                        setRecommendedBookId('')
                        setComparisonRequested(false)
                      }}
                    >
                      Change
                    </button>
                  </article>
                ) : (
                  <p className="compare-select-hint">
                    Select any result below to set your first book.
                  </p>
                )}
                <BookSearch
                  books={filteredBooks}
                  search={search}
                  onSearchChange={setSearch}
                  onSelectBook={selectPrimaryBook}
                  selectedBookId={primaryBook?.id}
                />
              </section>

              <section className="compare-recommendations">
                <div className="compare-panel-heading">
                  <span className="compare-step compare-step-purple">2</span>
                  <div>
                    <h3>Smart recommendations</h3>
                    <p>Catalog matches based on title, author, and category.</p>
                  </div>
                </div>
                {primaryBook && recommendations.length ? (
                  <div className="compare-recommendation-list">
                    {recommendations.map(({ book, reason }) => (
                      <article className="compare-recommendation" key={book.id}>
                        <div className="compare-recommendation-cover">
                          <BookCover book={book} />
                        </div>
                        <div className="compare-recommendation-info">
                          <h4>{book.title}</h4>
                          <p>{book.author}</p>
                          <small>{reason}</small>
                          <span className={book.available_copies > 0
                            ? 'compare-available'
                            : 'compare-unavailable'}>
                            {book.available_copies} available
                          </span>
                        </div>
                        <button
                          type="button"
                          className="compare-recommendation-button"
                          disabled={busy}
                          onClick={() => compareRecommendation(book)}
                        >
                          <ArrowLeftRight size={14} />
                          Compare
                        </button>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="compare-recommendation-empty">
                    <BookOpen size={25} />
                    <p>{primaryBook
                      ? 'No similar books were found in this catalog.'
                      : 'Choose a book first to see matching recommendations.'}</p>
                  </div>
                )}
              </section>
            </div>

            {comparisonRequested && leftComparedBook && rightComparedBook ? (
              <>
                <div className="compare-book-grid">
                  {[leftComparedBook, rightComparedBook].map((book, index) => (
                    <article
                      className={`compare-book-card compare-book-card-${index + 1}`}
                      key={book.id}
                    >
                      <div className="compare-book-cover">
                        <BookCover book={book} />
                      </div>
                      <div className="compare-book-info">
                        <span className="compare-book-category">{book.category}</span>
                        <h3>{book.title}</h3>
                        <p className="compare-book-subtitle">
                          {index === 0 ? 'Library collection title' : 'Another library title'}
                        </p>
                        <dl>
                          <div><dt>Author</dt><dd>{book.author}</dd></div>
                          <div>
                            <dt>Publisher</dt>
                            <dd>{comparisonMetadata[book.id]
                              ?.publisher || 'Not listed'}</dd>
                          </div>
                          <div>
                            <dt>Published</dt>
                            <dd>{comparisonMetadata[book.id]
                              ?.publishedDate || 'Not listed'}</dd>
                          </div>
                          <div><dt>Total copies</dt><dd>{book.total_copies}</dd></div>
                          <div>
                            <dt>Available</dt>
                            <dd className={book.available_copies > 0
                              ? 'compare-available'
                              : 'compare-unavailable'}>
                              {book.available_copies} {book.available_copies === 1
                                ? 'copy'
                                : 'copies'}
                            </dd>
                          </div>
                        </dl>
                        <button
                          type="button"
                          className="compare-details-button"
                          onClick={() => setSelectedBook(book)}
                        >
                          View details <ChevronRight size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="compare-analysis-grid">
                  <section className="compare-summary">
                    <h3><Library size={19} /> Comparison Summary</h3>
                    <div className="compare-table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Feature</th>
                            <th>{leftComparedBook.title}</th>
                            <th>{rightComparedBook.title}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <th scope="row">Author</th>
                            <td>{leftComparedBook.author}</td>
                            <td>{rightComparedBook.author}</td>
                          </tr>
                          <tr>
                            <th scope="row">Category</th>
                            <td>{leftComparedBook.category}</td>
                            <td>{rightComparedBook.category}</td>
                          </tr>
                          <tr>
                            <th scope="row">Publisher</th>
                            <td>{leftMetadata?.publisher || 'Not listed'}</td>
                            <td>{rightMetadata?.publisher || 'Not listed'}</td>
                          </tr>
                          <tr>
                            <th scope="row">Publication year</th>
                            <td>{leftYear || 'Not listed'}</td>
                            <td>{rightYear || 'Not listed'}</td>
                          </tr>
                          <tr>
                            <th scope="row">Total copies</th>
                            <td>{leftComparedBook.total_copies}</td>
                            <td>{rightComparedBook.total_copies}</td>
                          </tr>
                          <tr>
                            <th scope="row">Available copies</th>
                            <td>{leftComparedBook.available_copies}</td>
                            <td>{rightComparedBook.available_copies}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <aside className="compare-insights">
                    <h3><Star size={18} /> Quick Insights</h3>
                    <ul>
                      {comparisonInsights.map(insight => (
                        <li key={insight}>
                          <CheckCircle size={16} />
                          <span>{insight}</span>
                        </li>
                      ))}
                    </ul>
                    {leftYear && rightYear && (
                      <p className="compare-year-note">
                        Listed publication years: {leftYear} and {rightYear}.
                      </p>
                    )}
                  </aside>
                </div>
                <div className="compare-save-row">
                  <p>Save this pair to your student account to revisit it later.</p>
                  <button
                    type="button"
                    className="compare-save-button"
                    disabled={busy || isComparisonSaved}
                    onClick={saveCurrentComparison}
                  >
                    {isComparisonSaved ? 'Saved to my comparisons' : 'Save comparison'}
                  </button>
                </div>
              </>
            ) : null}

            {savedComparisons.length > 0 && (
              <section className="compare-saved-list">
                <div className="compare-panel-heading">
                  <span className="compare-step compare-step-saved">
                    <Star size={15} />
                  </span>
                  <div>
                    <h3>My saved comparisons</h3>
                    <p>Saved to your student account.</p>
                  </div>
                </div>
                <div className="compare-saved-items">
                  {savedComparisons.map(comparison => {
                    const savedBook = books.find(book =>
                      book.id === comparison.book_id
                    )
                    const savedRecommendation = books.find(book =>
                      book.id === comparison.recommended_book_id
                    )
                    return (
                      <article className="compare-saved-item" key={comparison.id}>
                        <button
                          type="button"
                          className="compare-saved-open"
                          onClick={() => restoreSavedComparison(comparison)}
                        >
                          <span>
                            {savedBook?.title || 'Book no longer in catalog'}
                            <ArrowLeftRight size={14} />
                            {savedRecommendation?.title || 'Book no longer in catalog'}
                          </span>
                          <small>Saved {formatDashboardDate(comparison.created_at)}</small>
                        </button>
                        <button
                          type="button"
                          className="compare-saved-delete"
                          aria-label="Remove saved comparison"
                          disabled={busy}
                          onClick={() => deleteSavedComparison(comparison)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </article>
                    )
                  })}
                </div>
              </section>
            )}
          </section>
)}
          </>
        )}
      </main>
    </div>
  )
}
