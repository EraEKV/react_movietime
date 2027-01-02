import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router'
import App from './App'
import CountryClosed from './components/Layout/CountryClosed'
import ErrorBoundary from './components/Layout/ErrorBoundary'
import { initI18n, preloadDictionaries } from './shared/i18n'
import { registerLibraryListeners } from './store/libraryListeners'
import { registerPreferenceListeners, startAuthSync } from './store/listeners'
import { store } from './store/store'
import { registerTvListeners } from './store/tvListeners'
import { prepareIntro } from './storage/introStorage'
import { isExperimentOn } from './storage/experimentsStorage'
import { watchImageLoading } from './shared/lib/imageLoading'
import { isCountryClosed } from './shared/lib/country'
import { isNewDesign } from './shared/lib/design'
import { recoverOnce } from './shared/lib/staleApp'
import '@fontsource-variable/onest'
import '@fontsource-variable/unbounded'
import './shared/styles/global.css'

// First of all: what is saved below would look like an earlier visit.
prepareIntro()

// Listeners are registered once, before the first render, and live as long as the store.
registerPreferenceListeners(store.getState)
// Before startAuthSync: the library listener must already be listening for the first auth result.
registerLibraryListeners(store.getState, store.dispatch)
registerTvListeners()
// Not awaited: the auth SDK arrives as its own chunk; until then auth.status is 'loading'.
void startAuthSync(store.dispatch)
watchImageLoading()
// A lazy page whose file a deploy has removed: fetch the new version of the app instead of
// leaving the page empty. When that isn't possible the error reaches the boundary in Layout.
window.addEventListener('vite:preloadError', (event) => {
  if (recoverOnce()) event.preventDefault()
})

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element in index.html')

// Asked in parallel with the dictionary; the app does not wait for the answer.
const countryClosed = isCountryClosed()

// The first render waits for the `common` dictionary (a few kB) so no raw keys flash.
await initI18n(
  store.getState().preferences.language,
  window.location.pathname === '/'
    ? ['home', ...(isExperimentOn('mood') || isNewDesign() ? ['mood'] : [])]
    : [],
)

const app = createRoot(root)
app.render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)

void countryClosed.then((closed) => {
  if (closed) app.render(<CountryClosed />)
})

preloadDictionaries()
