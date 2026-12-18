DROP TABLE IF EXISTS `bock_import`;--> statement-breakpoint
UPDATE `progress_snapshots`
SET
	`snapshot_version` = 3,
	`data` = json_object(
		'version', 3,
		'savedAt', json_extract(`data`, '$.savedAt'),
		'baseEb', json_extract(`data`, '$.baseEb'),
		'se', json_extract(`data`, '$.se'),
		'pe', json_extract(`data`, '$.pe'),
		'te', json_extract(`data`, '$.te'),
		'gold', json_extract(`data`, '$.gold'),
		'geEarned', json_extract(`data`, '$.geEarned'),
		'geSpent', json_extract(`data`, '$.geSpent'),
		'prestiges', json_extract(`data`, '$.prestiges'),
		'ships', json(json_extract(`data`, '$.ships')),
		'completion', json(CASE
			WHEN json_extract(`data`, '$.completion') IS NOT NULL
			THEN json_object('score', json_extract(`data`, '$.completion.score'))
			ELSE NULL
		END),
		'virtue', json(CASE
			WHEN json_extract(`data`, '$.virtue') IS NOT NULL
			THEN json_object(
				'shiftCount', json_extract(`data`, '$.virtue.shiftCount'),
				'resets', json_extract(`data`, '$.virtue.resets'),
				'lockedByEgg', json(json_extract(`data`, '$.virtue.lockedByEgg'))
			)
			ELSE NULL
		END),
		'inventory', json(CASE
			WHEN json_extract(`data`, '$.inventory.normal') IS NOT NULL
			THEN json_object(
				'normal', json_object(
					'total', json_extract(`data`, '$.inventory.normal.total'),
					'rarities', json(json_extract(`data`, '$.inventory.normal.rarities')),
					'uniqueT4Legendary', json_extract(`data`, '$.inventory.normal.uniqueT4Legendary')
				)
			)
			ELSE NULL
		END),
		'legendaryMap', json(COALESCE(
			json_extract(`data`, '$.legendaryMap'),
			CASE
				WHEN json_type(`data`, '$.inventory.normal.byTier') = 'object'
				THEN (
					SELECT json_group_object(substr(`key`, 1, length(`key`) - 2), `value`)
					FROM json_each(`data`, '$.inventory.normal.byTier')
					WHERE `key` LIKE '%:3'
				)
				ELSE NULL
			END
		)),
		'farms', json(CASE
			WHEN json_type(`data`, '$.farms') = 'array'
			THEN (
				SELECT json_group_array(
					json_object(
						'type', json_extract(`value`, '$.type'),
						'eggId', json_extract(`value`, '$.eggId')
					)
				)
				FROM json_each(`data`, '$.farms')
			)
			ELSE NULL
		END)
	)
WHERE `snapshot_version` < 3;