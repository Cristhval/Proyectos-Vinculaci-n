import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Modulos from './components/Modulos'
import Pillars from './components/Pillars'
import Roles from './components/Roles'
import Monitoreo from './components/Monitoreo'
import Preguntas from './components/Preguntas'
import Footer from './components/Footer'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-bg-soft text-ink overflow-x-hidden">
      <Navbar />
      <main>
        <Hero />
        <Roles />
        <Modulos />
        <Pillars />
        <Monitoreo />
        <Preguntas />
      </main>
      <Footer />
    </div>
  )
}
