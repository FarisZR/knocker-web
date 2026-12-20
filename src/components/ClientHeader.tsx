interface HeaderProps {
	light: boolean
	onTheme: () => void
	openSettings: () => void
	isPending: boolean
}
export function ClientHeader({
	light,
	onTheme,
	openSettings,
	isPending
}: HeaderProps) {
	return (
		<header>
			<img
				alt='Knocker Web'
				height='26'
				src={light ? './logos/knocker-black.svg' : './logos/knocker.svg'}
				width='148'
			/>
			<div className='tools'>
				<button
					aria-label='Light theme'
					aria-pressed={light}
					className='gear'
					onClick={onTheme}
					type='button'
				>
					<svg
						aria-hidden='true'
						fill='none'
						stroke='currentColor'
						strokeWidth='1.8'
						viewBox='0 0 24 24'
					>
						<circle cx='12' cy='12' r='4' />
						<path d='M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2m0-16-2 2M6 18l-2 2' />
					</svg>
				</button>
				<button
					aria-label='Settings'
					className='gear'
					disabled={isPending}
					onClick={openSettings}
					type='button'
				>
					<svg
						aria-hidden='true'
						fill='none'
						stroke='currentColor'
						strokeLinejoin='round'
						strokeWidth='1.8'
						viewBox='0 0 24 24'
					>
						<path d='M10 2h4l.7 2.6 2 .9 2.4-1.1 2.1 3.5-2 2v4.2l2 2-2.1 3.5-2.4-1.1-2 .9L14 22h-4l-.7-2.6-2-.9-2.4 1.1-2.1-3.5 2-2V9.9l-2-2 2.1-3.5 2.4 1.1 2-.9z' />
						<circle cx='12' cy='12' r='3.3' />
					</svg>
				</button>
			</div>
		</header>
	)
}
