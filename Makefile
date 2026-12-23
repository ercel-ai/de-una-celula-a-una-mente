.PHONY: prueba rapida web docs figuras clases

prueba: ## todas las comprobaciones
	node --test pruebas/*.test.mjs

rapida: ## solo números y documentos
	node --test pruebas/numeros.test.mjs pruebas/documentos.test.mjs

web: ## la obra, en http://localhost:8000
	python3 -m http.server 8000 --directory web

docs: ## vuelve a escribir tablas y figuras desde los datos
	node herramientas/figuras.mjs
	node herramientas/resultados.mjs
	node herramientas/portada.mjs
