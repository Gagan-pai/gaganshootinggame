import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import './App.css'

function Gun() {
  const ref = useRef()
  const { camera } = useThree()

  useFrame(() => {
    if (!ref.current) return

    const offset = new THREE.Vector3(-0.48, -0.38, -0.85)
    ref.current.position.copy(camera.position)
    ref.current.quaternion.copy(camera.quaternion)
    ref.current.position.add(
      offset.applyQuaternion(camera.quaternion)
    )
  })

  return (
    <group ref={ref}>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.25, 0.2, 0.62]} />
        <meshStandardMaterial color="#343b46" metalness={0.85} roughness={0.25} />
      </mesh>

      <mesh position={[0, -0.22, 0.18]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[0.19, 0.42, 0.24]} />
        <meshStandardMaterial color="#17191d" roughness={0.7} />
      </mesh>

      <mesh position={[0, 0, -0.35]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 0.2, 20]} />
        <meshStandardMaterial color="#08090b" metalness={0.9} />
      </mesh>

      <mesh position={[0, 0.12, 0.05]}>
        <boxGeometry args={[0.07, 0.05, 0.45]} />
        <meshStandardMaterial color="#111820" />
      </mesh>
    </group>
  )
}

function Bottle({ id, position }) {
  return (
    <group position={position} userData={{ bottleId: id }}>
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.23, 0.27, 1.1, 24]} />
        <meshPhysicalMaterial
          color="#28d4ad"
          roughness={0.1}
          metalness={0.05}
          transparent
          opacity={0.85}
        />
      </mesh>

      <mesh position={[0, 1.28, 0]}>
        <cylinderGeometry args={[0.09, 0.16, 0.2, 20]} />
        <meshPhysicalMaterial color="#28d4ad" roughness={0.1} />
      </mesh>

      <mesh position={[0, 1.43, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.12, 20]} />
        <meshStandardMaterial color="#d5c49a" />
      </mesh>
    </group>
  )
}

function Fragments({ position }) {
  const group = useRef()
  const velocities = useRef(
    Array.from({ length: 14 }, () => new THREE.Vector3(
      (Math.random() - 0.5) * 4,
      Math.random() * 4 + 1,
      (Math.random() - 0.5) * 3
    ))
  )

  useFrame((_, delta) => {
    if (!group.current) return

    group.current.children.forEach((piece, i) => {
      piece.position.addScaledVector(velocities.current[i], delta)
      velocities.current[i].y -= 5 * delta
      piece.rotation.x += delta * 5
      piece.rotation.z += delta * 4
    })
  })

  return (
    <group ref={group} position={position}>
      {Array.from({ length: 14 }, (_, i) => (
        <mesh key={i} position={[
          (Math.random() - 0.5) * 0.3,
          0.7 + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.3
        ]}>
          <icosahedronGeometry args={[0.09, 0]} />
          <meshPhysicalMaterial color="#73ffe0" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  )
}

function Shooting({ onHit, onMiss, setFlash }) {
  const { camera, gl, scene } = useThree()
  const raycaster = useRef(new THREE.Raycaster())
  const dragging = useRef(false)
  const tapStart = useRef(null)
  const lastTap = useRef(0)
  const lastPosition = useRef({ x: 0, y: 0 })
  const rotation = useRef({ yaw: 0, pitch: 0 })
  const cooldown = useRef(false)

  useEffect(() => {
    const canvas = gl.domElement

    const pointerDown = event => {
      dragging.current = true
      lastPosition.current = { x: event.clientX, y: event.clientY }
      tapStart.current = {
        x: event.clientX,
        y: event.clientY,
        time: Date.now()
      }

      try {
        canvas.setPointerCapture(event.pointerId)
      } catch {}
    }

    const pointerMove = event => {
      if (!dragging.current) return

      const dx = event.clientX - lastPosition.current.x
      const dy = event.clientY - lastPosition.current.y

      lastPosition.current = { x: event.clientX, y: event.clientY }

      rotation.current.yaw -= dx * 0.004
      rotation.current.pitch -= dy * 0.004

      rotation.current.pitch = THREE.MathUtils.clamp(
        rotation.current.pitch,
        -0.65,
        0.65
      )

      camera.rotation.order = 'YXZ'
      camera.rotation.y = rotation.current.yaw
      camera.rotation.x = rotation.current.pitch
    }

    const pointerUp = () => {
      dragging.current = false

      if (!tapStart.current) return

      const start = tapStart.current
      tapStart.current = null

      const dx = lastPosition.current.x - start.x
      const dy = lastPosition.current.y - start.y
      const duration = Date.now() - start.time

      if (Math.hypot(dx, dy) > 12 || duration > 350) return

      const now = Date.now()

      if (now - lastTap.current < 400) {
        lastTap.current = 0
        fire()
      } else {
        lastTap.current = now
      }
    }

    const fire = () => {
      if (cooldown.current) return

      cooldown.current = true
      setTimeout(() => {
        cooldown.current = false
      }, 350)

      raycaster.current.setFromCamera(new THREE.Vector2(0, -0.25), camera)

      setFlash(true)
      setTimeout(() => setFlash(false), 100)

      const hits = raycaster.current.intersectObjects(scene.children, true)
      let bottleId = null

      for (const hit of hits) {
        let object = hit.object

        while (object) {
          if (object.userData.bottleId !== undefined) {
            bottleId = object.userData.bottleId
            break
          }
          object = object.parent
        }

        if (bottleId !== null) break
      }

      if (bottleId !== null) onHit(bottleId)
      else onMiss()
    }

    const buttonFire = () => fire()

    canvas.addEventListener('pointerdown', pointerDown)
    canvas.addEventListener('pointermove', pointerMove)
    canvas.addEventListener('pointerup', pointerUp)
    canvas.addEventListener('pointercancel', pointerUp)
    window.addEventListener('bottle-fire', buttonFire)

    return () => {
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointermove', pointerMove)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('pointercancel', pointerUp)
      window.removeEventListener('bottle-fire', buttonFire)
    }
  }, [camera, gl, scene, onHit, onMiss, setFlash])

  return null
}
function Tree({ position, scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.13, 0.2, 2.4, 8]} />
        <meshStandardMaterial color="#60452d" />
      </mesh>

      <mesh position={[0, 2.5, 0]}>
        <coneGeometry args={[0.9, 2, 10]} />
        <meshStandardMaterial color="#164d2b" roughness={1} />
      </mesh>

      <mesh position={[0, 3.25, 0]}>
        <coneGeometry args={[0.68, 1.7, 10]} />
        <meshStandardMaterial color="#236b38" roughness={1} />
      </mesh>

      <mesh position={[0, 3.85, 0]}>
        <coneGeometry args={[0.43, 1.3, 10]} />
        <meshStandardMaterial color="#347e42" roughness={1} />
      </mesh>
    </group>
  )
}

function Scene({ level, broken, onHit, onMiss, setFlash }) {
  const bottleCount = Math.min(level, 10)

  const positions = Array.from({ length: bottleCount }, (_, i) => {
    let row, column, rowCount, x

    if (i < 5) {
      row = 0
      column = i
      rowCount = Math.min(bottleCount, 5)
      x = (column - (rowCount - 1) / 2) * 1.15
    } else if (i < 9) {
      row = 1
      column = i - 5
      rowCount = Math.min(bottleCount - 5, 4)
      x = (column - (rowCount - 1) / 2) * 1.15 + 0.575
    } else {
      row = 2
      x = 0
    }

    return [x, 0, -4.2 - row * 2.1]
  })

  const trees = [
    [-7, 0, -3, 1.4],
    [-8, 0, -9, 1.7],
    [-6, 0, -14, 1.5],
    [-4, 0, -12, 1.1],
    [7, 0, -3, 1.4],
    [8, 0, -9, 1.7],
    [6, 0, -14, 1.5],
    [4, 0, -12, 1.1],
    [-11, 0, -18, 1.8],
    [11, 0, -18, 1.8]
  ]

  return (
    <>
      <color attach="background" args={['#a8d9ed']} />
      <fog attach="fog" args={['#a8d9ed', 20, 45]} />

      <ambientLight intensity={1.5} />
      <hemisphereLight
        args={['#d8f0ff', '#456b35', 1.2]}
      />
      <directionalLight
        position={[-5, 12, 6]}
        intensity={2.5}
        castShadow
      />

      {/* Forest grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, -5]}>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#416d35" roughness={1} />
      </mesh>

      {/* Clear shooting lane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.035, -5]}>
        <planeGeometry args={[8, 22]} />
        <meshStandardMaterial color="#b4a17a" roughness={1} />
      </mesh>

      {/* Forest trees kept outside the target lane */}
      {trees.map(([x, y, z, scale], i) => (
        <Tree
          key={i}
          position={[x, y, z]}
          scale={scale}
        />
      ))}

      {/* Distant forest backdrop */}
      <mesh position={[0, 4, -22]}>
        <boxGeometry args={[45, 12, 1]} />
        <meshStandardMaterial color="#315d36" />
      </mesh>

      {/* Bottles on a bright target platform */}
      <mesh position={[0, 0.08, -4]}>
        <boxGeometry args={[Math.max(3, Math.min(level, 10) * 1.5), 0.16, 1.2]} />
        <meshStandardMaterial color="#ded1a9" roughness={0.9} />
      </mesh>

      {positions.map((position, index) =>
        broken.includes(index)
          ? <Fragments key={index} position={position} />
          : <Bottle key={index} id={index} position={position} />
      )}

      <Gun />
      <Shooting
        onHit={onHit}
        onMiss={onMiss}
        setFlash={setFlash}
      />
    </>
  )
}
function BackgroundMusic() {
  const [enabled, setEnabled] = useState(false)
  const audioRef = useRef(null)

  const toggleMusic = async () => {
    if (!audioRef.current) {
      audioRef.current = new Audio('/sounds/background-music.mp3')
      audioRef.current.loop = true
      audioRef.current.volume = 0.4
    }

    const audio = audioRef.current

    if (enabled) {
      audio.pause()
      setEnabled(false)
    } else {
      try {
        await audio.play()
        setEnabled(true)
      } catch (error) {
        console.error('Music playback failed:', error)
      }
    }
  }

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
  }, [])

  return (
    <button
      className="music-toggle"
      onClick={toggleMusic}
      type="button"
      aria-label={enabled ? "Turn music off" : "Turn music on"}
    >
      {enabled ? '🔊' : '🔇'}
    </button>
  )
}
function playGunshotSound() {
  try {
    const AudioClass = window.AudioContext || window.webkitAudioContext
    const audio = new AudioClass()
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()

    oscillator.type = 'sawtooth'
    oscillator.frequency.setValueAtTime(150, audio.currentTime)
    oscillator.frequency.exponentialRampToValueAtTime(35, audio.currentTime + 0.16)

    gain.gain.setValueAtTime(0.22, audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18)

    oscillator.connect(gain)
    gain.connect(audio.destination)
    oscillator.start()
    oscillator.stop(audio.currentTime + 0.19)

    setTimeout(() => audio.close(), 400)
  } catch (error) {
    console.warn('Gunshot sound unavailable', error)
  }
}

function playBottleBreakSound() {
  const sound = new Audio('/sounds/bottle-break.mp3?v=2')
  sound.volume = 0.9
  sound.currentTime = 0

  sound.play().catch(error => {
    console.warn('Glass breaking sound failed:', error)
  })
}

export default function App() {
  useEffect(() => {
    const requestLandscape = async () => {
      try {
        if (screen.orientation?.lock) {
          await screen.orientation.lock('landscape')
        }
      } catch (error) {
        console.log('Landscape lock requires fullscreen or browser support.')
      }
    }

    const enterFullscreen = async () => {
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen()
        }
        await requestLandscape()
      } catch (error) {
        console.log('Fullscreen unavailable.')
      }
    }

    document.addEventListener('click', enterFullscreen, { once: true })

    return () => {
      document.removeEventListener('click', enterFullscreen)
      try {
        screen.orientation?.unlock()
      } catch {}
    }
  }, [])

  const [level, setLevel] = useState(1)
  const [attempts, setAttempts] = useState(3)
  const [score, setScore] = useState(0)
  const [broken, setBroken] = useState([])
  const [message, setMessage] = useState('TAP A BOTTLE TO SHOOT')
  const [flash, setFlash] = useState(false)
  const lastGunTap = useRef(0)

  const handleGunTap = () => {
    const now = Date.now()

    if (now - lastGunTap.current < 450) {
      window.dispatchEvent(new Event("bottle-fire"))
      lastGunTap.current = 0
    } else {
      lastGunTap.current = now
    }
  }
  const [isLoading, setIsLoading] = useState(true)
  const [countdown, setCountdown] = useState(3)

  useEffect(() => {
    const countdownTimer = setInterval(() => {
      setCountdown(current => Math.max(0, current - 1))
    }, 1000)

    const loadingTimer = setTimeout(() => setIsLoading(false), 3000)

    return () => {
      clearInterval(countdownTimer)
      clearTimeout(loadingTimer)
    }
  }, [])

  const hit = id => {
    if (attempts <= 0 || broken.includes(id) || broken.length === Math.min(level, 10)) return

    playBottleBreakSound()

    setBroken(old => {
      const next = [...old, id]
      setMessage(next.length === level ? 'LEVEL CLEARED!' : 'DIRECT HIT! BOTTLE BROKEN!')
      return next
    })
    setAttempts(a => a - 1)
    setScore(s => s + 10)
  }

  const miss = () => {
    if (attempts <= 0 || broken.length === Math.min(level, 10)) return

    playGunshotSound()
    setAttempts(a => a - 1)
    setMessage('MISSED! TRY AGAIN.')
  }

  const restart = () => {
    setBroken([])
    setAttempts((level <= 10 ? Math.min(level * 3, 20) : 30 - level))
    setMessage('TAP A BOTTLE TO SHOOT')
  }

  const exitToLevelOne = () => {
    setLevel(1)
    setBroken([])
    setAttempts(3)
    setMessage('TAP A BOTTLE TO SHOOT')
  }
  const nextLevel = () => {
    const next = level + 1
    setLevel(next)
    setBroken([])
    setAttempts((next <= 10 ? Math.min(next * 3, 20) : 30 - next))
    setMessage('TAP A BOTTLE TO SHOOT')
  }

  const cleared = broken.length === Math.min(level, 10)
  const gameOver = attempts === 0 && !cleared

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="loading-rotate-message">
          <div style={{ fontSize: "55px" }}>📱 ↻</div>
          <h2>PLEASE ROTATE YOUR PHONE</h2>
          <p>Rotate your phone to landscape to start Bottle Break 3D.</p>
        </div>
        <div className="loading-content">
          <div className="loading-icon">🍾</div>
          <h1>BOTTLE BREAK <span>3D</span></h1>
          <p className="loading-tagline">AIM. SHOOT. BREAK.</p>
          <div className="loading-track">
            <div className="loading-progress"></div>
          </div>
          <p className="loading-text">LOADING GAME...</p>
          <div className="loading-countdown">{countdown > 0 ? countdown : 'GO!'}</div>
          <p className="developer-credit">DEVELOPED BY</p>
          <h2>Gagan Gaming Limited</h2>
        </div>
      </div>
    )
  }

  return (
    <div className="game-container">
      <div className="rotate-message">
        <div>
          <div style={{fontSize: "55px"}}>📱 ↻</div>
          <h2>PLEASE ROTATE YOUR PHONE</h2>
          <p>Play Bottle Break 3D in landscape mode.</p>
        </div>
      </div>
      

      <div className="scene-container">
        <BackgroundMusic />
        <Canvas camera={{ position: [0, 2.5, 7], fov: 55 }}>
          <Scene
            level={level}
            broken={broken}
            onHit={hit}
            onMiss={miss}
            setFlash={setFlash}
          />
        </Canvas>
        <div className="game-hud">
          <span>LEVEL {level}</span>
          <span>SHOTS {attempts}</span>
          <span>SCORE {score}</span>
        </div>
        {!cleared && (
          <div className="game-status-overlay">{message}</div>
        )}
        <div className="crosshair">+</div>
        {flash && <div className="muzzle-flash">✦</div>}

        {cleared && level < 20 && (
          <div className="level-cleared-overlay">
            <h2>LEVEL {level} COMPLETED!</h2>
            <div className="level-actions"><button className="game-button" onClick={nextLevel}>NEXT LEVEL</button><button className="exit-button" onClick={exitToLevelOne}>EXIT</button></div>
          </div>
        )}

        {cleared && level === 20 && (
          <div className="level-cleared-overlay">
            <h2>LEVEL {level} COMPLETED!</h2>
          </div>
        )}
      </div>


      





      {gameOver && (
        <button className="game-button" onClick={restart}>RESTART LEVEL</button>
      )}
    </div>
  )
}































