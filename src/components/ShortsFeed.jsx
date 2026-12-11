
import { useEffect, useRef, useState } from 'react'

function ShortsFeed({ posts, loading, onBack }) {
  const feedRef = useRef(null)
  const [muted, setMuted] = useState(true)

  useEffect(() => {
    const feed = feedRef.current
    if (!feed) return

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target.querySelector('video')
        if (!video) return

        if (entry.isIntersecting) {
          video.muted = muted
          video.play().catch(() => {})
        } else {
          video.pause()
        }
      })
    }, {
      root: feed,
      threshold: 0.7
    })

    const cards = feed.querySelectorAll('.nex-short-card')
    cards.forEach(card => observer.observe(card))

    return () => observer.disconnect()
  }, [posts, muted])

  if (loading) {
    return (
      <div style={styles.screen}>
        <p>Loading NEXORA SHORTS...</p>
      </div>
    )
  }

  return (
    <div style={styles.screen} ref={feedRef}>
      <button style={styles.backButton} onClick={onBack}>
        ← Back
      </button>

      {posts.length === 0 ? (
        <div style={styles.empty}>
          <h2>NEXORA SHORTS</h2>
          <p>No Shorts yet. Be the first to publish one!</p>
          <button onClick={onBack}>Return home</button>
        </div>
      ) : (
        posts.map(post => (
          <article className="nex-short-card" key={post.id} style={styles.card}>
            <video
              src={post.media_url}
              muted={muted}
              loop
              playsInline
              preload="metadata"
              style={styles.video}
            />

            <div style={styles.topLabel}>
              NEXORA SHORTS
            </div>

            <div style={styles.actions}>
              <button
                style={styles.actionButton}
                onClick={() => setMuted(!muted)}
                title={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? '🔇' : '🔊'}
                <small>{muted ? 'Muted' : 'Sound'}</small>
              </button>
            </div>

            <div style={styles.details}>
              <strong>@{post.profiles?.username || 'creator'}</strong>
              <p>{post.caption}</p>
              <small> NEXORA SHORTS </small>
            </div>
          </article>
        ))
      )}
    </div>
  )
}

const styles = {
  screen: {
    position: 'fixed',
    inset: 0,
    zIndex: 1000,
    background: '#000',
    color: '#fff',
    overflowY: 'auto',
    scrollSnapType: 'y mandatory',
    scrollbarWidth: 'none'
  },
  card: {
    position: 'relative',
    width: '100%',
    height: '100dvh',
    minHeight: '500px',
    background: '#000',
    scrollSnapAlign: 'start',
    scrollSnapStop: 'always',
    overflow: 'hidden'
  },
  video: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    background: '#000'
  },
  backButton: {
    position: 'fixed',
    top: '20px',
    left: '20px',
    zIndex: 20,
    padding: '12px 18px',
    border: '1px solid #ffffff55',
    borderRadius: '25px',
    background: '#111c',
    color: '#fff',
    cursor: 'pointer'
  },
  topLabel: {
    position: 'absolute',
    top: '25px',
    left: '50%',
    transform: 'translateX(-50%)',
    fontWeight: 'bold',
    color: '#00d9ff',
    letterSpacing: '3px',
    pointerEvents: 'none'
  },
  actions: {
    position: 'absolute',
    right: '22px',
    bottom: '150px',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  actionButton: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '5px',
    border: 'none',
    background: '#1119',
    color: '#fff',
    fontSize: '27px',
    cursor: 'pointer'
  },
  details: {
    position: 'absolute',
    left: '22px',
    right: '85px',
    bottom: '35px',
    textShadow: '0 2px 8px #000',
    pointerEvents: 'none'
  },
  empty: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    textAlign: 'center',
    padding: '25px'
  }
}

export default ShortsFeed
