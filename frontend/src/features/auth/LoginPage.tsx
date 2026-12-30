import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, Eye, EyeOff, UserPlus } from 'lucide-react'
import type ReCAPTCHA from 'react-google-recaptcha'
import { useAuth } from '@/hooks/useAuth'
import type { ProveedorSocial } from '@/config/api'
import AlertaFormulario from './components/AlertaFormulario'
import BotonesSociales, { NOMBRE_PROVEEDOR } from './components/BotonesSociales'
import CaptchaField from './components/CaptchaField'
import PantallaAcceso from './components/PantallaAcceso'
import { claseBotonPrimario, claseEtiqueta, claseInput } from './components/estilos'
import { proveedorSesion } from '@/lib/sesion'
import { despertarServicios } from '@/lib/despertar'
import Aviso from '@/components/ui/Aviso'
import { atributosInputCorreo, normalizarCorreo, sugerenciaCorreo } from '@/utils/correo'
import AvisoCorreoTildes from './components/AvisoCorreoTildes'

function mensajeSocial(error: string | null, proveedor: string | null): string | null {
  if (!error) return null
  const nombre = NOMBRE_PROVEEDOR[proveedor as ProveedorSocial] ?? 'el proveedor'
  if (error === 'cuenta_no_registrada') {
    return `Tu cuenta de ${nombre} no está registrada. Solicita acceso con tu correo institucional.`
  }
  if (error === 'solicitud_pendiente') return 'Tu solicitud de acceso está en revisión. Te avisaremos por correo.'
  if (error === 'solicitud_rechazada') return 'Tu solicitud de acceso no fue aprobada. Contacta al administrador.'
  return `No se pudo completar el inicio de sesión con ${nombre}. Inténtalo de nuevo.`
}

export default function LoginPage() {
  const { login } = useAuth()
  const { requiereCaptcha, aceptaUsuario } = proveedorSesion()
  const [params] = useSearchParams()
  const captchaRef = useRef<ReCAPTCHA>(null)
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [captcha, setCaptcha] = useState<string | null>(null)
  const [verPassword, setVerPassword] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(() => mensajeSocial(params.get('error'), params.get('proveedor')))
  const [invalidos, setInvalidos] = useState<Set<'usuario' | 'password'>>(new Set())
  const [servidorDespertando, setServidorDespertando] = useState(false)

  useEffect(() => {
    despertarServicios()
  }, [])

  useEffect(() => {
    if (!cargando) {
      setServidorDespertando(false)
      return
    }
    const timer = window.setTimeout(() => setServidorDespertando(true), 5000)
    return () => window.clearTimeout(timer)
  }, [cargando])

  // Con "@" se trata como correo: sin espacios y en minúsculas antes de validar.
  const esCorreo = usuario.includes('@')
  const usuarioNormalizado = esCorreo ? normalizarCorreo(usuario) : usuario.trim()
  const sugerencia = esCorreo ? sugerenciaCorreo(usuarioNormalizado) : null

  const limpiar = (campo: 'usuario' | 'password') =>
    setInvalidos((prev) => { const n = new Set(prev); n.delete(campo); return n })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const faltan = new Set<'usuario' | 'password'>()
    if (!usuarioNormalizado) faltan.add('usuario')
    if (!password) faltan.add('password')
    if (faltan.size > 0) {
      setInvalidos(faltan)
      setError(aceptaUsuario ? 'Escribe tu usuario o correo y tu contraseña.' : 'Escribe tu correo y tu contraseña.')
      return
    }
    if (!aceptaUsuario && !esCorreo) {
      setInvalidos(new Set(['usuario']))
      setError('Escribe tu correo institucional completo, por ejemplo nombre@unl.edu.ec.')
      return
    }
    if (sugerencia) {
      setInvalidos(new Set(['usuario']))
      setError(null)
      return
    }
    setInvalidos(faltan)
    if (requiereCaptcha && !captcha) {
      setError('Marca la casilla "No soy un robot" para continuar.')
      return
    }

    setCargando(true)
    setError(null)
    const fallo = await login({ usuario: usuarioNormalizado, password, captcha_token: captcha ?? '' })
    setCargando(false)
    if (fallo) {
      setError(fallo)
      // Un token de reCAPTCHA solo vale una vez: hay que volver a marcar la casilla.
      captchaRef.current?.reset()
      setCaptcha(null)
    }
  }

  return (
    <PantallaAcceso
      titulo="Bienvenido de nuevo."
      subtitulo="Ingresa con tu cuenta institucional."
      accion={
        <div className="flex items-center gap-3 text-xs">
          <span className="hidden text-ink-muted sm:inline">¿No tienes acceso?</span>
          <Link
            to="/registro"
            className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-line bg-white px-3.5 text-sm font-medium text-ink transition-colors hover:border-ink-light hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <UserPlus size={15} aria-hidden="true" />
            Solicitar acceso
          </Link>
        </div>
      }
      pie={
        <p className="text-center text-xs leading-relaxed text-ink-muted">
          Acceso exclusivo con correo institucional <span className="font-medium text-ink">@unl.edu.ec</span>.{' '}
          <Link to="/registro" className="font-medium text-ink underline underline-offset-2 transition-colors hover:text-accent">
            Solicitar acceso
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {params.get('error') === 'cuenta_no_registrada' ? (
          <Aviso variante="advertencia" titulo="Cuenta sin acceso al sistema">
            Usa tu cuenta institucional <span className="font-semibold">@unl.edu.ec</span> o{' '}
            <Link to="/registro" className="font-semibold underline underline-offset-2">solicita acceso</Link>.
          </Aviso>
        ) : <AlertaFormulario mensaje={error} />}

        <div>
          <label htmlFor="usuario" className={claseEtiqueta}>{aceptaUsuario ? 'Usuario o correo' : 'Correo institucional'}</label>
          <input
            id="usuario"
            type="text"
            autoComplete="username"
            {...atributosInputCorreo}
            value={usuario}
            onChange={(e) => { setUsuario(e.target.value); limpiar('usuario') }}
            className={claseInput(invalidos.has('usuario'))}
            placeholder={aceptaUsuario ? 'usuario o nombre@unl.edu.ec' : 'nombre@unl.edu.ec'}
            aria-invalid={invalidos.has('usuario') || Boolean(sugerencia)}
          />
          {sugerencia && (
            <AvisoCorreoTildes sugerencia={sugerencia} onUsar={(correo) => { setUsuario(correo); limpiar('usuario') }} />
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="password" className="block text-xs font-medium text-ink-muted">Contraseña</label>
            <Link to="/recuperar" className="text-xs text-ink-muted underline underline-offset-2 transition-colors hover:text-ink">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={verPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); limpiar('password') }}
              className={`${claseInput(invalidos.has('password'))} pr-10`}
              placeholder="••••••••"
              aria-invalid={invalidos.has('password')}
            />
            <button
              type="button"
              onClick={() => setVerPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded text-ink-light transition-colors hover:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {verPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {requiereCaptcha && (
          <CaptchaField value={captcha} ref={captchaRef} onChange={(token) => { setCaptcha(token); if (token) setError(null) }} />
        )}

        <button type="submit" disabled={cargando || (requiereCaptcha && !captcha)} className={claseBotonPrimario}>
          {cargando
            ? servidorDespertando
              ? 'Despertando el servidor, puede tardar hasta 1 minuto…'
              : 'Ingresando…'
            : 'Iniciar sesión'}
          {!cargando && (
            <ArrowUpRight size={14} aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          )}
        </button>
      </form>

      <BotonesSociales />
    </PantallaAcceso>
  )
}
