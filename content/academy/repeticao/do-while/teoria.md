## Primeiro faz, depois pergunta

O `while` testa antes. O `do-while` executa o corpo e **só depois** testa a condição. Por isso o corpo roda **pelo menos uma vez**:

```java
int nota;
do {
    System.out.print("Nota (0 a 10): ");
    nota = sc.nextInt();
} while (nota < 0 || nota > 10);
```

Faz sentido aqui: você precisa ler a nota antes de saber se ela é válida.

## Detalhes da sintaxe

- Repare no `;` depois do `while (...)`. No do-while ele é obrigatório.
- A variável usada na condição precisa existir **fora** do bloco `do { }`. Por isso `int nota;` vem antes.

## Onde ele aparece

| Situação | Por que do-while |
|---|---|
| validar entrada | precisa ler antes de validar |
| menu de opções | o menu aparece ao menos uma vez |
| "jogar de novo?" | a primeira partida sempre acontece |

## Comparando

| while | do-while |
|---|---|
| testa antes | testa depois |
| pode rodar 0 vezes | roda 1 vez ou mais |

> Com Scanner, garanta que a entrada termina: se o programa pede de novo e ninguém digita, ele fica esperando.
