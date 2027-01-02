import { cx } from '../../lib/cx'
import styles from './ActionButton.module.css'

/** `main` is the one turquoise action of the page, `save` keeps something for later. */
export type ActionTone = 'main' | 'save'

export const actionClass = (tone?: ActionTone): string => cx(styles.action, tone && styles[tone])
