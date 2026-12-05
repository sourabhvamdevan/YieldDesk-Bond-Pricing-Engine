run:
	docker build -t yubi-bond . && docker run --rm yubi-bond

test:
	cd backend && npm test
