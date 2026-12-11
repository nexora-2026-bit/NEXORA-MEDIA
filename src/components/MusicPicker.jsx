
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

function MusicPicker({ onSelect, selectedTrackId }) {
  const [tracks, setTracks] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [playingId, setPlayingId] = useState(null)

  const audioRef = useRef(null)

  useEffect(() => {
    let active = true

    async function loadMusic() {
      setLoading(true)
      setError('')

      const { data, error } = await supabase
        .from('music_tracks')
        .select(`
          id,
          title,
          artist,
          audio_url,
          cover_url,
          duration_seconds,
          allowed_placements
        `)
        .eq('is_active', true)
        .contains('allowed_placements', ['short'])
        .order('title', { ascending: true })

      if (!active) return

      if (error) {
        setError(error.message)
      } else {
        setTracks(data || [])
      }

      setLoading(false)
    }

    loadMusic()

    return () => {
      active = false
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
  }, [])

  function togglePreview(track) {
    if (playingId === track.id) {
      audioRef.current?.pause()
      audioRef.current = null
      setPlayingId(null)
      return
    }

    if (audioRef.current) {
      audioRef.current.pause()
    }

    const audio = new Audio(track.audio_url)
    audioRef.current = audio

    audio.onended = () => {
      setPlayingId(null)
      audioRef.current = null
    }

    audio.onerror = () => {
      setPlayingId(null)
      setError('Unable to preview this song.')
      audioRef.current = null
    }

    setPlayingId(track.id)

    audio.play().catch(() => {
      setPlayingId(null)
      setError('Song preview could not start.')
      audioRef.current = null
    })
  }

  function chooseTrack(track) {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }

    setPlayingId(null)
    onSelect?.(track)
  }

  function clearSelection() {
    onSelect?.(null)
  }

  const filteredTracks = tracks.filter(track => {
    const text = `${track.title || ''} ${track.artist || ''}`.toLowerCase()
    return text.includes(search.toLowerCase())
  })

  const formatDuration = seconds => {
    if (!seconds) return '0:00'

    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = Math.floor(seconds % 60)

    return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
  }

  return (
    <div style={styles.container}>
      <div style={styles.heading}>
        <div>
          <h2 style={styles.title}>♫ Add Music</h2>
          <p style={styles.subtitle}>
            Choose a song for your Short
          </p>
        </div>

        {selectedTrackId && (
          <button style={styles.removeButton} onClick={clearSelection}>
            Remove music
          </button>
        )}
      </div>

      <input
        style={styles.search}
        type="text"
        placeholder="Search songs or artists..."
        value={search}
        onChange={event => setSearch(event.target.value)}
      />

      {loading && (
        <p style={styles.message}>Loading music library...</p>
      )}

      {error && (
        <p style={styles.error}>{error}</p>
      )}

      {!loading && !error && filteredTracks.length === 0 && (
        <p style={styles.message}>
          No songs found. Try another search.
        </p>
      )}

      <div style={styles.trackList}>
        {filteredTracks.map(track => {
          const selected = selectedTrackId === track.id
          const playing = playingId === track.id

          return (
            <div
              key={track.id}
              style={{
                ...styles.track,
                border: selected
                  ? '1px solid #00e5ff'
                  : '1px solid #26364f'
              }}
            >
              <div style={styles.trackInfo}>
                {track.cover_url ? (
                  <img
                    src={track.cover_url}
                    alt=""
                    style={styles.cover}
                  />
                ) : (
                  <div style={styles.coverPlaceholder}>♫</div>
                )}

                <div style={styles.trackText}>
                  <strong style={styles.trackTitle}>
                    {track.title}
                  </strong>

                  <span style={styles.artist}>
                    {track.artist || 'Unknown artist'}
                  </span>

                  <span style={styles.duration}>
                    {formatDuration(track.duration_seconds)}
                  </span>
                </div>
              </div>

              <div style={styles.actions}>
                <button
                  style={styles.previewButton}
                  onClick={() => togglePreview(track)}
                >
                  {playing ? 'Ⅱ' : '▶'}
                </button>

                <button
                  style={{
                    ...styles.selectButton,
                    background: selected ? '#087d87' : '#087cff'
                  }}
                  onClick={() => chooseTrack(track)}
                >
                  {selected ? 'Selected' : 'Use song'}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <p style={styles.notice}>
        Only use music that you own or have permission to distribute.
      </p>
    </div>
  )
}

const styles = {
  container: {
    width: '100%',
    background: '#0b1424',
    border: '1px solid #1e3552',
    borderRadius: '16px',
    padding: '18px',
    color: '#fff',
    boxSizing: 'border-box'
  },

  heading: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
    marginBottom: '16px'
  },

  title: {
    margin: 0,
    fontSize: '21px',
    color: '#00e5ff'
  },

  subtitle: {
    margin: '5px 0 0',
    color: '#91a4bd',
    fontSize: '13px'
  },

  search: {
    width: '100%',
    padding: '13px',
    background: '#101e32',
    border: '1px solid #30445e',
    borderRadius: '10px',
    color: '#fff',
    outline: 'none',
    boxSizing: 'border-box',
    marginBottom: '15px'
  },

  trackList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    maxHeight: '350px',
    overflowY: 'auto'
  },

  track: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    padding: '10px',
    background: '#101e32',
    borderRadius: '12px',
    flexWrap: 'wrap'
  },

  trackInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '11px',
    minWidth: 0
  },

  cover: {
    width: '52px',
    height: '52px',
    objectFit: 'cover',
    borderRadius: '9px'
  },

  coverPlaceholder: {
    width: '52px',
    height: '52px',
    borderRadius: '9px',
    background: '#172d48',
    display: 'grid',
    placeItems: 'center',
    color: '#00e5ff',
    fontSize: '25px'
  },

  trackText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },

  trackTitle: {
    fontSize: '14px'
  },

  artist: {
    color: '#a8b7ca',
    fontSize: '12px'
  },

  duration: {
    color: '#6f849e',
    fontSize: '11px'
  },

  actions: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center'
  },

  previewButton: {
    width: '38px',
    height: '38px',
    borderRadius: '50%',
    border: '1px solid #00e5ff',
    background: '#102c43',
    color: '#00e5ff',
    cursor: 'pointer'
  },

  selectButton: {
    border: 'none',
    borderRadius: '8px',
    padding: '10px 13px',
    color: '#fff',
    fontWeight: 'bold',
    cursor: 'pointer'
  },

  removeButton: {
    background: '#26364f',
    border: 'none',
    borderRadius: '8px',
    padding: '9px 12px',
    color: '#fff',
    cursor: 'pointer'
  },

  message: {
    color: '#a8b7ca',
    textAlign: 'center',
    padding: '20px'
  },

  error: {
    color: '#ff7777',
    fontSize: '13px'
  },

  notice: {
    color: '#8193aa',
    fontSize: '11px',
    marginTop: '15px'
  }
}

export default MusicPicker
