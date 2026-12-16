import java.util.Scanner;

public class Main {
    static int pontosA = 0;               // campos: valem na classe toda
    static int pontosB = 0;

    static void ponto(String time) {
        if (time.equals("A")) {
            pontosA++;
        } else if (time.equals("B")) {
            pontosB++;
        } else {
            System.out.println("Time desconhecido");
        }
    }

    static void mostrarPlacar() {
        System.out.println("Placar: A " + pontosA + " x " + pontosB + " B");
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String palavra = sc.next();
        while (!palavra.equals("FIM")) {
            ponto(palavra);
            palavra = sc.next();
        }
        mostrarPlacar();
        if (pontosA > pontosB) {
            System.out.println("Vence A");
        } else if (pontosB > pontosA) {
            System.out.println("Vence B");
        } else {
            System.out.println("Empate");
        }
    }
}
