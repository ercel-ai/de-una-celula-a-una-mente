PUERTO ?= 8000
.PHONY: prueba rapida formato web docs

prueba: ## todas las comprobaciones
	node --test pruebas/*.test.mjs

rapida: ## solo números y documentos
	node --test pruebas/numeros.test.mjs pruebas/documentos.test.mjs

formato: ## mira que el código sigue el estilo (clang-format 18, black y prettier)
	git ls-files '*.cpp' '*.h' '*.c' | grep -v /registros/ | xargs clang-format --dry-run -Werror
	black --check -q .
	npx prettier --check .

web: ## la obra, en http://localhost:8000 (otro puerto: make web PUERTO=8080)
	python3 -m http.server $(PUERTO) --directory web

docs: ## vuelve a escribir tablas y figuras desde los datos
	node herramientas/figuras.mjs
	node herramientas/resultados.mjs
	node herramientas/portada.mjs
	node herramientas/ingles.mjs
