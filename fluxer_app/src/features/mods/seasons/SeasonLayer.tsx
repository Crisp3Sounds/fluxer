// SPDX-License-Identifier: AGPL-3.0-or-later

import Accessibility from '@app/features/accessibility/state/Accessibility';
import styles from '@app/features/mods/seasons/SeasonLayer.module.css';
import {SeasonPainter} from '@app/features/mods/seasons/SeasonPainter';
import Seasons from '@app/features/mods/seasons/Seasons';
import Mods from '@app/features/mods/state/Mods';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useRef} from 'react';

export const SeasonLayer: React.FC = observer(() => {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const season = Accessibility.useReducedMotion ? null : Seasons.current;
	const {seasonAmount} = Mods.settings;
	useEffect(() => {
		if (!season || !canvasRef.current) return;
		const painter = new SeasonPainter(canvasRef.current, season, seasonAmount);
		return () => painter.stop();
	}, [season, seasonAmount]);
	if (!season) return null;
	return (
		<canvas
			key={season}
			ref={canvasRef}
			className={styles.season}
			aria-hidden
			data-overlay-pass-through="true"
			data-flx="mods.seasons.season-layer.season"
		/>
	);
});
