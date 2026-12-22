/* só para o linker: no celular quem responde é a libc do Android */
void *malloc(unsigned long n) { return 0; } void free(void *p) {} void *memcpy(void *a, const void *b, unsigned long n) { return a; } void *memset(void *a, int c, unsigned long n) { return a; } void *memmove(void *a, const void *b, unsigned long n) { return a; }
