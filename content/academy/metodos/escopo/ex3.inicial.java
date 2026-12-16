import java.util.Scanner;

public class Main {
    static void ponto(String time) {
        // some o ponto no time certo
    }

    static void mostrarPlacar() {
        System.out.println("Placar: A 0 x 0 B");
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String palavra = sc.next();
        while (!palavra.equals("FIM")) {
            ponto(palavra);
            palavra = sc.next();
        }
        mostrarPlacar();
    }
}
