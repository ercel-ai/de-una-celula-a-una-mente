PUERTO ?= 8000
.PHONY: prueba rapida web docs

prueba: ## todas las comprobaciones
	node --test pruebas/*.test.mjs

rapida: ## solo números y documentos
	node --test pruebas/numeros.test.mjs pruebas/documentos.test.mjs

web: ## la obra, en http://localhost:8000 (otro puerto: make web PUERTO=8080)
	python3 -m http.server $(PUERTO) --directory web

docs: ## vuelve a escribir tablas y figuras desde los datos
	node herramientas/figuras.mjs
	node herramientas/resultados.mjs
	node herramientas/portada.mjs
	node herramientas/ingles.mjs
