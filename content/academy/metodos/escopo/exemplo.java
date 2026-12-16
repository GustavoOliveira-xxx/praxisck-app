public class Main {
    static int chamadas = 0;               // campo: vale na classe toda

    static int dobro(int x) {
        chamadas++;                        // todos os métodos enxergam
        x = x * 2;                         // muda só a cópia
        return x;
    }

    public static void main(String[] args) {
        int n = 5;
        int resultado = dobro(n);
        System.out.println("n continua " + n + ", o dobro é " + resultado);

        String faixa;                      // declarada fora do if
        if (resultado > 8) {
            faixa = "alto";
        } else {
            faixa = "baixo";
        }
        System.out.println("Faixa: " + faixa);
        System.out.println("dobro foi chamado " + chamadas + " vez(es)");
    }
}
