import {loadValue, saveValue} from './storage'

function preference(enabled: string, disabled: string) {
	return (value: string) => {
		if (value === enabled) return true
		if (value === disabled) return false
		return null
	}
}

export function getAutoKnock() {
	return loadValue('knocker_auto_knock', preference('1', '0')) ?? false
}

export function setAutoKnock(enabled: boolean) {
	saveValue('knocker_auto_knock', enabled ? '1' : '0')
}

export function getLightTheme() {
	return loadValue('knocker_theme', preference('light', 'dark')) ?? false
}

export function setLightTheme(light: boolean) {
	saveValue('knocker_theme', light ? 'light' : 'dark')
}
